import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { compact, indiaDate } from '../discovery/entity-view.js';
import type { Plan, Prisma } from '../generated/prisma/client.js';
import type {
  EntityStatus,
  SubscriptionStatus,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AdminContext } from './admin-context.js';
import { badField, escapeLike } from './admin-listing.service.js';
import { audit } from './audit.js';
import { type Paging, pageOf } from './paging.js';
import { historyOf } from './review.js';

type Db = Prisma.TransactionClient;

const DAY_MS = 24 * 60 * 60 * 1000;

export const communityInput = z.strictObject({
  name: z.string().trim().min(2).max(200),
  kind: z.enum([
    'HOUSING_SOCIETY',
    'ASSOCIATION',
    'ALUMNI',
    'VILLAGE',
    'ORGANIZATION',
    'OTHER',
  ]),
  description: z.string().trim().max(2000).optional(),
  locationId: uuid.optional(),
  /** The account that runs it. */
  ownerId: uuid,
  status: z.enum(['DRAFT', 'PUBLISHED', 'SUSPENDED', 'REMOVED']),
});
export const memberInput = z.strictObject({
  role: z.enum(['member', 'administrator']),
  status: z.enum(['ACTIVE', 'REMOVED']),
});
export const planInput = z.strictObject({
  key: z
    .string()
    .trim()
    .regex(/^[a-z][a-z0-9_]{2,40}$/, 'Use small letters, digits and _'),
  name: z.string().trim().min(2).max(100),
  pricePaise: z.number().int().min(0).max(100_000_000),
  interval: z.enum(['MONTH', 'YEAR']),
  features: z.array(z.string().trim().min(1).max(200)).max(30),
  isActive: z.boolean(),
});
export const planChange = planInput.omit({ key: true });

type CommunityInput = z.infer<typeof communityInput>;

const communityInclude = {
  location: true,
  owner: { include: { profiles: { include: { entity: true } } } },
  _count: {
    select: { communityMembers: { where: { status: 'ACTIVE' } } },
  },
} satisfies Prisma.CommunityInclude;
type CommunityRow = Prisma.CommunityGetPayload<{
  include: typeof communityInclude;
}>;

/** Communities, plans and usage figures. */
@Injectable()
export class GrowthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
  ) {}

  // ---------- Communities ----------

  communities(filter: { q?: string; status?: EntityStatus }, paging: Paging) {
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.community.findMany({
          where: {
            status: filter.status,
            ...(filter.q
              ? {
                  name: { contains: escapeLike(filter.q), mode: 'insensitive' },
                }
              : {}),
          },
          include: communityInclude,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          ...window,
        }),
      communityView,
    );
  }

  async community(id: string) {
    const [row, members, history] = await Promise.all([
      this.communityRow(this.prisma, id),
      this.prisma.communityMember.findMany({
        where: { communityId: id, status: { not: 'REMOVED' } },
        include: {
          user: { include: { profiles: { include: { entity: true } } } },
        },
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
        take: 200,
      }),
      historyOf(this.prisma, id),
    ]);
    return {
      ...communityView(row),
      members: members.map((m) => ({
        id: m.id,
        displayName: nameOf(m.user),
        role: m.role,
        status: m.status,
      })),
      history,
    };
  }

  async createCommunity(admin: AdminContext, input: CommunityInput) {
    const id = await this.prisma.$transaction(async (db) => {
      await this.checkCommunity(db, input);
      const { id } = await db.community.create({ data: input });
      await db.communityMember.create({
        data: {
          communityId: id,
          userId: input.ownerId,
          role: 'administrator',
          status: 'ACTIVE',
        },
      });
      await audit(db, admin, 'community.created', {
        objectType: 'community',
        objectId: id,
      });
      return id;
    });
    return this.community(id);
  }

  async updateCommunity(
    admin: AdminContext,
    id: string,
    input: CommunityInput,
  ) {
    await this.prisma.$transaction(async (db) => {
      const before = await this.communityRow(db, id);
      await this.checkCommunity(db, input);
      await db.community.update({
        where: { id },
        data: {
          ...input,
          description: input.description ?? null,
          locationId: input.locationId ?? null,
        },
      });
      const membership = { role: 'administrator', status: 'ACTIVE' } as const;
      await db.communityMember.upsert({
        where: {
          communityId_userId: { communityId: id, userId: input.ownerId },
        },
        create: { communityId: id, userId: input.ownerId, ...membership },
        update: membership,
      });
      await audit(db, admin, 'community.updated', {
        objectType: 'community',
        objectId: id,
        metadata: {
          before: {
            name: before.name,
            status: before.status,
            ownerId: before.ownerId,
          },
        },
      });
    });
    return this.community(id);
  }

  async updateMember(
    admin: AdminContext,
    id: string,
    memberId: string,
    input: z.infer<typeof memberInput>,
  ) {
    await this.prisma.$transaction(async (db) => {
      const { ownerId } = await this.communityRow(db, id);
      const member = await db.communityMember.findFirst({
        where: { id: memberId, communityId: id },
      });
      if (!member) throw notFound();
      if (member.userId === ownerId)
        throw new Problem(
          409,
          'IN_USE',
          'Choose another owner for the community first',
        );
      await db.communityMember.update({
        where: { id: memberId },
        data: input,
      });
      await audit(db, admin, 'community.member_updated', {
        objectType: 'community',
        objectId: id,
        metadata: { memberId, ...input },
      });
    });
    return this.community(id);
  }

  private async communityRow(db: Db, id: string) {
    const row = await db.community.findUnique({
      where: { id },
      include: communityInclude,
    });
    if (!row) throw notFound();
    return row;
  }

  private async checkCommunity(db: Db, input: CommunityInput) {
    const owner = await db.user.findUnique({ where: { id: input.ownerId } });
    if (owner?.status !== 'ACTIVE')
      throw badField('ownerId', 'Choose an active account');
    if (
      input.locationId &&
      !(await db.location.findUnique({ where: { id: input.locationId } }))
    )
      throw badField('locationId', 'Unknown place');
  }

  // ---------- Plans and subscriptions ----------

  async plans() {
    const rows = await this.prisma.plan.findMany({
      include: { _count: { select: { subscriptions: true } } },
      orderBy: [{ pricePaise: 'asc' }, { key: 'asc' }],
    });
    return {
      items: rows.map((p) => ({
        ...planView(p),
        subscriptions: p._count.subscriptions,
      })),
    };
  }

  createPlan(admin: AdminContext, input: z.infer<typeof planInput>) {
    return this.prisma.$transaction(async (db) => {
      if (await db.plan.findUnique({ where: { key: input.key } }))
        throw new Problem(409, 'DUPLICATE', 'A plan with this key exists');
      const plan = await db.plan.create({ data: input });
      await audit(db, admin, 'plan.created', {
        objectType: 'plan',
        objectId: plan.id,
        metadata: input,
      });
      return { ...planView(plan), subscriptions: 0 };
    });
  }

  updatePlan(
    admin: AdminContext,
    id: string,
    input: z.infer<typeof planChange>,
  ) {
    return this.prisma.$transaction(async (db) => {
      const before = await db.plan.findUnique({
        where: { id },
        include: { _count: { select: { subscriptions: true } } },
      });
      if (!before) throw notFound();
      // Payments refer to the plan, so its price must not change under them.
      if (
        before._count.subscriptions &&
        (before.pricePaise !== input.pricePaise ||
          before.interval !== input.interval)
      )
        throw new Problem(
          409,
          'IN_USE',
          'People pay this price. Add a new plan and switch this one off',
        );
      const plan = await db.plan.update({ where: { id }, data: input });
      await audit(db, admin, 'plan.updated', {
        objectType: 'plan',
        objectId: id,
        metadata: { before: planView(before) },
      });
      return { ...planView(plan), subscriptions: before._count.subscriptions };
    });
  }

  deletePlan(admin: AdminContext, id: string) {
    return this.prisma.$transaction(async (db) => {
      const plan = await db.plan.findUnique({
        where: { id },
        include: { _count: { select: { subscriptions: true } } },
      });
      if (!plan) throw notFound();
      if (plan._count.subscriptions)
        throw new Problem(
          409,
          'IN_USE',
          'This plan has subscriptions. Switch it off instead',
        );
      await db.plan.delete({ where: { id } });
      await audit(db, admin, 'plan.deleted', {
        objectType: 'plan',
        objectId: id,
        metadata: { key: plan.key },
      });
    });
  }

  /** Read only: the payment provider is the one that changes these. */
  subscriptions(filter: { status?: SubscriptionStatus }, paging: Paging) {
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.subscription.findMany({
          where: filter,
          include: {
            plan: true,
            user: { include: { profiles: { include: { entity: true } } } },
            organization: { include: { entity: true } },
            community: true,
            payments: { orderBy: { createdAt: 'desc' }, take: 24 },
          },
          orderBy: [{ currentPeriodEnd: 'asc' }, { id: 'asc' }],
          ...window,
        }),
      (s) => ({
        id: s.id,
        plan: planView(s.plan),
        holder:
          s.organization?.entity.displayName ??
          s.community?.name ??
          nameOf(s.user),
        status: s.status,
        currentPeriodEnd: s.currentPeriodEnd.toISOString(),
        payments: s.payments.map((p) =>
          compact({
            id: p.id,
            amountPaise: p.amountPaise,
            status: p.status,
            invoiceNumber: p.invoiceNumber,
            paidAt: p.paidAt?.toISOString(),
          }),
        ),
      }),
    );
  }

  // ---------- Analytics ----------

  /**
   * Totals only. A rate is left out when nothing was counted, because 0% and
   * "nobody tried" are different answers. Days are Indian days.
   */
  async analytics(given: { from?: string; to?: string }) {
    const to = given.to ?? indiaDate(new Date())!;
    const from =
      given.from ?? indiaDate(new Date(dayStart(to).getTime() - 29 * DAY_MS))!;
    const start = dayStart(from);
    const end = new Date(dayStart(to).getTime() + DAY_MS);
    if (start >= end) throw badField('to', 'Choose a day after the first one');
    if (end.getTime() - start.getTime() > 366 * DAY_MS)
      throw badField('from', 'Choose at most one year');
    const createdAt = { gte: start, lt: end };
    const searches = { createdAt };
    const [total, found, used, zero, requests, connections, retention] =
      await Promise.all([
        this.prisma.searchQueryLog.count({ where: searches }),
        this.prisma.searchQueryLog.count({
          where: { ...searches, resultCount: { gt: 0 } },
        }),
        this.prisma.searchQueryLog.count({
          where: {
            ...searches,
            OR: [{ clickedPosition: { not: null } }, { markedHelpful: true }],
          },
        }),
        this.prisma.searchQueryLog.groupBy({
          by: ['sanitizedQuery'],
          where: { ...searches, resultCount: 0 },
          _count: true,
          orderBy: [
            { _count: { sanitizedQuery: 'desc' } },
            { sanitizedQuery: 'asc' },
          ],
          take: 25,
        }),
        this.prisma.contactRequest.groupBy({
          by: ['status'],
          where: { createdAt, status: { not: 'PENDING' } },
          _count: true,
        }),
        this.prisma.connection.count({ where: { createdAt } }),
        this.prisma.$queryRaw<{ joined: number; stayed: number }[]>`
          SELECT count(*)::int AS joined,
                 count(*) FILTER (WHERE EXISTS (
                   SELECT 1 FROM user_sessions s
                   WHERE s.user_id = u.id AND s.last_used_at >= u.created_at + interval '30 days'))::int AS stayed
          FROM users u
          WHERE u.created_at >= ${start} AND u.created_at < ${end}
            AND u.created_at < now() - interval '30 days'`,
      ]);
    const answered = requests.reduce((sum, r) => sum + r._count, 0);
    const accepted = requests.find((r) => r.status === 'ACCEPTED')?._count ?? 0;
    const { joined, stayed } = retention[0]!;
    return compact({
      from,
      to,
      // PRD 22: found something and used it, or made an agreed connection.
      northStar: used + connections,
      searches: total,
      searchSuccessRate: rate(found, total),
      searchUseRate: rate(used, total),
      zeroResultQueries: zero.map((z) => ({
        query: z.sanitizedQuery,
        count: z._count,
      })),
      requests: answered,
      requestAcceptanceRate: rate(accepted, answered),
      retention30Day: rate(stayed, joined),
    });
  }
}

const rate = (part: number, whole: number) =>
  whole ? part / whole : undefined;
const dayStart = (day: string) => new Date(`${day}T00:00:00+05:30`);

const nameOf = (u: { profiles: { entity: { displayName: string } }[] }) =>
  u.profiles[0]?.entity.displayName ?? 'Account without a profile';

const communityView = (c: CommunityRow) =>
  compact({
    id: c.id,
    name: c.name,
    kind: c.kind,
    description: c.description,
    locationId: c.locationId,
    locationName: c.location?.name,
    ownerId: c.ownerId,
    ownerName: nameOf(c.owner),
    status: c.status,
    memberCount: c._count.communityMembers,
  });

const planView = (p: Plan) => ({
  id: p.id,
  key: p.key,
  name: p.name,
  pricePaise: p.pricePaise,
  interval: p.interval,
  features: Array.isArray(p.features) ? p.features.map(String) : [],
  isActive: p.isActive,
});
