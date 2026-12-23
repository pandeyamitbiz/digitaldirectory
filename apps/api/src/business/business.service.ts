import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { DAY_MS } from '../account/limits.js';
import { requireAdult, type UserContext } from '../account/user-context.js';
import { businessInput, newSlug } from '../admin/listing-input.js';
import { ACTION, isOfficial } from '../admin/review.js';
import { badField, notFound, Problem } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { CONFIG, type AppEnv } from '../config.js';
import {
  compact,
  hoursView,
  indiaDate,
  locationRef,
} from '../discovery/entity-view.js';
import { Prisma } from '../generated/prisma/client.js';
import { refuseContactDetails } from '../people/profile-input.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import { ANYONE, auditOwner, EDITORS, requireRole } from './access.js';
import {
  applyChange,
  checkCategories,
  currentValues,
  pendingOf,
  realChanges,
  REVIEWED,
  reviewedInclude,
  reviewedShape,
} from './change.js';

type Db = Prisma.TransactionClient;

/** New listings one person may have waiting for a check. */
const MAX_WAITING = 3;
/** Fewer than this could point at one customer. (PRD E13-05) */
const SMALLEST_COUNT = 5;
const MAX_BRANCHES = 50;

const summary = z.string().trim().max(2000);
const { services, hours, branches } = businessInput.shape;

export const businessCreate = z
  .strictObject({
    ...reviewedShape,
    summary,
    locationId: uuid,
    addressLine: z.string().trim().max(500),
    isAppointmentOnly: z.boolean(),
  })
  .partial()
  .required({ name: true, categoryIds: true, locationId: true });
export const businessUpdate = z
  .strictObject({
    ...reviewedShape,
    summary,
    isAppointmentOnly: z.boolean(),
    services,
    hours,
  })
  .partial();
type BusinessUpdate = z.infer<typeof businessUpdate>;
export const branchInput = branches.element
  .omit({ id: true })
  .extend({ isPrimary: z.boolean().default(false) });
export const statsQuery = z
  .object({ from: z.iso.date().optional(), to: z.iso.date().optional() })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    path: ['to'],
    message: 'Must not be before the start',
  });

const include = {
  ...reviewedInclude,
  location: true,
  source: true,
  emergencyListing: true,
  services: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  availabilities: {
    where: { branchId: null, dayOfWeek: { not: null } },
    orderBy: [{ dayOfWeek: 'asc' }, { opensMinute: 'asc' }],
  },
  organization: {
    include: {
      organizationBranches: {
        include: { location: true },
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
      },
    },
  },
} satisfies Prisma.DirectoryEntityInclude;

/** A business as its own people see and change it. */
@Injectable()
export class BusinessService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  async mine(user: UserContext) {
    const rows = await this.prisma.organizationMember.findMany({
      where: {
        userId: user.id,
        status: 'ACTIVE',
        organization: { entity: { status: { not: 'REMOVED' } } },
      },
      include: { organization: { include: { entity: true } } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const waiting = await this.prisma.contactRequest.groupBy({
      by: ['targetEntityId'],
      where: {
        targetEntityId: { in: rows.map((r) => r.organizationId) },
        recipientUserId: null,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      _count: true,
    });
    const counts = new Map(waiting.map((w) => [w.targetEntityId, w._count]));
    return {
      items: rows.map(({ organization: o, role }) =>
        compact({
          id: o.entityId,
          displayName: o.entity.displayName,
          displayNameHi: o.entity.displayNameHi,
          status: o.entity.status,
          role,
          hasPendingChange: o.pendingChange !== null,
          newEnquiries: counts.get(o.entityId) ?? 0,
        }),
      ),
    };
  }

  async get(user: UserContext, id: string) {
    const role = await requireRole(this.prisma, user, id, ANYONE);
    const row = await this.prisma.directoryEntity.findUniqueOrThrow({
      where: { id },
      include,
    });
    const o = row.organization!;
    const returned =
      row.status === 'DRAFT'
        ? await this.prisma.auditLog.findFirst({
            where: { objectId: id, action: ACTION.returned },
            orderBy: { createdAt: 'desc' },
          })
        : null;
    return compact({
      id,
      status: row.status,
      role,
      ...currentValues(row),
      summary: row.summary ?? '',
      location: row.location && locationRef(row.location),
      isAppointmentOnly: o.isAppointmentOnly,
      services: row.services.map((s) =>
        compact({
          id: s.id,
          name: s.name,
          nameHi: s.nameHi,
          priceMinPaise: s.priceMinPaise,
          priceMaxPaise: s.priceMaxPaise,
          isActive: s.isActive,
        }),
      ),
      hours: row.availabilities.map(hoursView),
      branches: o.organizationBranches.map(branchView),
      pendingChange: o.pendingChange ? pendingOf(o) : undefined,
      returnedBecause: returned?.reason,
    });
  }

  /** Starts hidden. Publishing it is the check that this person may speak for it. */
  async create(user: UserContext, input: z.infer<typeof businessCreate>) {
    requireAdult(user);
    refuseContactDetails({ name: input.name, summary: input.summary });
    const id = await this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      const waiting = await db.organizationMember.count({
        where: {
          userId: user.id,
          role: 'OWNER',
          organization: {
            entity: { status: { in: ['DRAFT', 'PENDING_REVIEW'] } },
          },
        },
      });
      if (waiting >= MAX_WAITING)
        throw new Problem(
          409,
          'TOO_MANY',
          'Wait until we have checked the businesses you added',
        );
      await checkPlace(db, input.locationId);
      await checkCategories(db, input.categoryIds);
      const row = await db.directoryEntity.create({
        data: {
          type: 'ORGANIZATION',
          status: 'PENDING_REVIEW',
          displayName: input.name,
          slug: newSlug(input.name),
          summary: input.summary || null,
          locationId: input.locationId,
          organization: {
            create: {
              kind: 'BUSINESS',
              claimState: 'CLAIMED',
              isAppointmentOnly: input.isAppointmentOnly,
              organizationMembers: {
                create: { userId: user.id, role: 'OWNER', status: 'ACTIVE' },
              },
              organizationBranches: {
                create: {
                  name: input.name,
                  locationId: input.locationId,
                  addressLine: input.addressLine || null,
                  isPrimary: true,
                },
              },
            },
          },
        },
        include: reviewedInclude,
      });
      await applyChange(db, row, input, this.config.CHANNEL_HASH_KEY);
      await auditOwner(db, user, ACTION.created, row.id);
      return row.id;
    });
    return this.get(user, id);
  }

  async update(user: UserContext, id: string, input: BusinessUpdate) {
    refuseContactDetails({
      name: input.name,
      nameHi: input.nameHi,
      summary: input.summary,
      ...Object.fromEntries(
        (input.services ?? []).flatMap((s, i) => [
          [`services.${i}.name`, s.name],
          [`services.${i}.nameHi`, s.nameHi],
        ]),
      ),
    });
    await this.change(user, id, async (db, row) => {
      await checkCategories(db, input.categoryIds);
      const o = row.organization!;
      const asked = Object.fromEntries(
        REVIEWED.filter((k) => input[k] !== undefined).map((k) => [
          k,
          input[k],
        ]),
      );
      // Setting a value back to what is public takes it out of the waiting change.
      const change = realChanges(row, { ...pendingOf(o), ...asked });
      const isPublic = row.status === 'PUBLISHED';
      if (isPublic) {
        const waits = Object.keys(change).length > 0;
        await db.organization.update({
          where: { entityId: id },
          data: {
            pendingChange: waits ? change : Prisma.DbNull,
            pendingChangeAt: waits ? new Date() : null,
          },
        });
      } else await applyChange(db, row, change, this.config.CHANNEL_HASH_KEY);

      if (input.summary !== undefined)
        await db.directoryEntity.update({
          where: { id },
          data: { summary: input.summary || null },
        });
      if (input.isAppointmentOnly !== undefined)
        await db.organization.update({
          where: { entityId: id },
          data: { isAppointmentOnly: input.isAppointmentOnly },
        });
      if (input.services) {
        await db.service.deleteMany({ where: { entityId: id } });
        await db.service.createMany({
          data: input.services.map(({ id: _old, ...s }) => ({
            ...s,
            entityId: id,
          })),
        });
      }
      if (input.hours) {
        await db.availability.deleteMany({
          where: { entityId: id, branchId: null, dayOfWeek: { not: null } },
        });
        await db.availability.createMany({
          data: input.hours.map((h) => ({ ...h, entityId: id })),
        });
      }
    });
    return this.get(user, id);
  }

  // ---------- Branches ----------

  async addBranch(
    user: UserContext,
    id: string,
    input: z.infer<typeof branchInput>,
  ) {
    return this.change(user, id, async (db) => {
      const count = await db.organizationBranch.count({
        where: { organizationId: id },
      });
      if (count >= MAX_BRANCHES)
        throw new Problem(409, 'TOO_MANY', 'There are too many branches');
      return this.writeBranch(db, id, null, input, count === 0);
    });
  }

  async updateBranch(
    user: UserContext,
    id: string,
    branchId: string,
    input: z.infer<typeof branchInput>,
  ) {
    return this.change(user, id, async (db) => {
      const branch = await db.organizationBranch.findFirst({
        where: { id: branchId, organizationId: id },
      });
      if (!branch) throw notFound();
      return this.writeBranch(db, id, branchId, input, branch.isPrimary);
    });
  }

  async removeBranch(user: UserContext, id: string, branchId: string) {
    await this.change(user, id, async (db) => {
      const { count } = await db.organizationBranch.deleteMany({
        where: { id: branchId, organizationId: id },
      });
      if (!count) throw notFound();
      const rest = await db.organizationBranch.findMany({
        where: { organizationId: id },
        orderBy: { createdAt: 'asc' },
      });
      if (rest[0] && !rest.some((b) => b.isPrimary))
        await db.organizationBranch.update({
          where: { id: rest[0].id },
          data: { isPrimary: true },
        });
    });
  }

  private async writeBranch(
    db: Db,
    organizationId: string,
    branchId: string | null,
    input: z.infer<typeof branchInput>,
    mustBePrimary: boolean,
  ) {
    refuseContactDetails({ name: input.name, addressLine: input.addressLine });
    await checkPlace(db, input.locationId);
    const isPrimary = input.isPrimary || mustBePrimary;
    if (isPrimary)
      await db.organizationBranch.updateMany({
        where: { organizationId },
        data: { isPrimary: false },
      });
    const data = {
      ...input,
      addressLine: input.addressLine ?? null,
      isPrimary,
    };
    return branchView(
      branchId
        ? await db.organizationBranch.update({
            where: { id: branchId },
            data,
            include: { location: true },
          })
        : await db.organizationBranch.create({
            data: { organizationId, ...data },
            include: { location: true },
          }),
    );
  }

  /** One change by an owner or manager, on a locked listing. */
  private change<T>(
    user: UserContext,
    id: string,
    apply: (
      db: Db,
      row: Prisma.DirectoryEntityGetPayload<{ include: typeof include }>,
    ) => Promise<T>,
  ): Promise<T> {
    requireAdult(user);
    return this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM directory_entities WHERE id = ${id}::uuid FOR UPDATE`;
      await requireRole(db, user, id, EDITORS);
      const row = await db.directoryEntity.findUniqueOrThrow({
        where: { id },
        include,
      });
      if (row.status === 'SUSPENDED' || row.status === 'REMOVED')
        throw new Problem(
          409,
          'LISTING_SUSPENDED',
          'This listing was taken down. Write to support.',
        );
      // Two of our own people answer for these.
      if (isOfficial(row))
        throw new Problem(
          409,
          'OFFICIAL_LISTING',
          'Our team keeps this listing. Write to support to change it.',
        );
      const result = await apply(db, row);
      await db.directoryEntity.update({
        where: { id },
        data: {
          version: { increment: 1 },
          // A listing that was sent back goes to the queue again.
          status: row.status === 'DRAFT' ? 'PENDING_REVIEW' : undefined,
        },
      });
      await auditOwner(db, user, ACTION.updated, id);
      await enqueueEntityChanged(db, id);
      return result;
    });
  }

  // ---------- Statistics ----------

  async stats(user: UserContext, id: string, q: z.infer<typeof statsQuery>) {
    await requireRole(this.prisma, user, id, EDITORS);
    const to = q.to ?? indiaDate(new Date())!;
    const from =
      q.from ??
      new Date(Date.parse(to) - 29 * DAY_MS).toISOString().slice(0, 10);
    const { _sum } = await this.prisma.listingView.aggregate({
      where: {
        entityId: id,
        day: { gte: new Date(from), lte: new Date(to) },
      },
      _sum: { views: true },
    });
    const start = new Date(`${from}T00:00:00+05:30`);
    const enquiries = await this.prisma.contactRequest.count({
      where: {
        targetEntityId: id,
        recipientUserId: null,
        createdAt: {
          gte: start,
          lt: new Date(Date.parse(`${to}T00:00:00+05:30`) + DAY_MS),
        },
      },
    });
    const enough = (n: number) => (n >= SMALLEST_COUNT ? n : undefined);
    return compact({
      from,
      to,
      views: enough(_sum.views ?? 0),
      enquiries: enough(enquiries),
    });
  }
}

async function checkPlace(db: Db, id: string) {
  if (!(await db.location.findUnique({ where: { id } })))
    throw badField('locationId', 'Unknown place');
}

export const branchView = (
  b: Prisma.OrganizationBranchGetPayload<{ include: { location: true } }>,
) =>
  compact({
    id: b.id,
    name: b.name,
    locationId: b.locationId,
    locationName: b.location.name,
    addressLine: b.addressLine,
    isPrimary: b.isPrimary,
  });
