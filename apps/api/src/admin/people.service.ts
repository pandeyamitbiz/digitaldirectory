import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { CONFIG, type AppEnv } from '../config.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  type ConsentPurpose,
  type ConsentStatus,
  TrustTier,
  type UserStatus,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AdminContext } from './admin-context.js';
import { escapeLike } from './admin-listing.service.js';
import { audit } from './audit.js';
import { OPEN_CASE, OPEN_PRIVACY, OPEN_VERIFICATION } from './case-state.js';
import { type Paging, pageOf } from './paging.js';
import { maskPhone } from './private-values.js';
import { historyOf } from './review.js';
import { decryptField } from './secrets.js';

type Db = Prisma.TransactionClient;

/** How long the portal may show a revealed value. */
const REVEAL_MS = 5 * 60 * 1000;

const reason = z.string().trim().min(3, 'Say why in a few words').max(500);

export const userAction = z.strictObject({
  action: z.enum(['RESTRICT', 'SUSPEND', 'RESTORE']),
  reason,
});
export const trustChange = z.strictObject({
  trustTier: z.enum(TrustTier),
  reason,
});
export const revealInput = z.strictObject({
  field: z.enum(['PHONE', 'EMAIL']),
  caseId: uuid,
  reason: z.string().trim().min(10, 'Say why you need it').max(500),
});
export const limitsInput = z
  .array(
    z.strictObject({
      tier: z.enum(TrustTier),
      key: z
        .string()
        .trim()
        .regex(/^[a-z][a-z_]{2,60}$/, 'Use small letters and _'),
      value: z.number().int().min(0).max(1_000_000),
    }),
  )
  .min(1)
  .max(100);

const NEXT_STATUS = {
  RESTRICT: 'RESTRICTED',
  SUSPEND: 'SUSPENDED',
  RESTORE: 'ACTIVE',
} as const;
const ACTION_NAME = {
  RESTRICT: 'user.restricted',
  SUSPEND: 'user.suspended',
  RESTORE: 'user.restored',
} as const;

const userInclude = {
  profiles: { include: { entity: true }, orderBy: { type: 'asc' } },
  _count: {
    select: {
      abuseReportsAsReportedUser: { where: { case: { status: OPEN_CASE } } },
    },
  },
} satisfies Prisma.UserInclude;
type UserRow = Prisma.UserGetPayload<{ include: typeof userInclude }>;

/** Changes an account. Also used by moderators from inside a case. */
export async function changeUserStatus(
  db: Db,
  admin: AdminContext,
  id: string,
  action: keyof typeof NEXT_STATUS,
  why: string,
) {
  await db.$queryRaw`SELECT 1 FROM users WHERE id = ${id}::uuid FOR UPDATE`;
  const user = await db.user.findUnique({ where: { id } });
  if (!user) throw notFound();
  if (user.status === 'DELETED' || user.status === 'DELETION_PENDING')
    throw new Problem(409, 'ACCOUNT_CLOSED', 'This account is closed');
  if (user.status === NEXT_STATUS[action])
    throw new Problem(
      409,
      'NOTHING_TO_CHANGE',
      'The account is already in this state',
    );
  await db.user.update({
    where: { id },
    data: { status: NEXT_STATUS[action] },
  });
  if (action === 'SUSPEND')
    await db.userSession.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  await audit(db, admin, ACTION_NAME[action], {
    objectType: 'user',
    objectId: id,
    reason: why,
  });
}

/**
 * Accounts as staff see them. Contact details are masked, and there is no
 * search by number or email: the directory never answers whose number this is,
 * not to its own staff either.
 */
@Injectable()
export class PeopleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  users(
    filter: { q?: string; status?: UserStatus; trustTier?: TrustTier },
    paging: Paging,
  ) {
    const { q, ...where } = filter;
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.user.findMany({
          where: {
            ...where,
            ...(!q
              ? {}
              : uuid.safeParse(q).success
                ? { id: q }
                : {
                    profiles: {
                      some: {
                        entity: {
                          displayName: {
                            contains: escapeLike(q),
                            mode: 'insensitive',
                          },
                        },
                      },
                    },
                  }),
          },
          include: userInclude,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          ...window,
        }),
      (u) => this.userView(u),
    );
  }

  async user(admin: AdminContext, id: string) {
    const row = await this.userRow(id);
    const [cases, history] = await Promise.all([
      this.openCases(admin, id),
      historyOf(this.prisma, id),
    ]);
    return {
      ...this.userView(row),
      profiles: row.profiles.map((p) => ({
        id: p.entityId,
        type: p.type,
        displayName: p.entity.displayName,
        status: p.entity.status,
      })),
      openCases: cases,
      history,
    };
  }

  async act(
    admin: AdminContext,
    id: string,
    input: z.infer<typeof userAction>,
  ) {
    await this.prisma.$transaction((db) =>
      changeUserStatus(db, admin, id, input.action, input.reason),
    );
    return this.user(admin, id);
  }

  async setTrust(
    admin: AdminContext,
    id: string,
    input: z.infer<typeof trustChange>,
  ) {
    await this.prisma.$transaction(async (db) => {
      const before = await db.user.findUnique({ where: { id } });
      if (!before) throw notFound();
      if (before.trustTier === input.trustTier)
        throw new Problem(
          409,
          'NOTHING_TO_CHANGE',
          'The account already has this trust level',
        );
      await db.user.update({
        where: { id },
        data: { trustTier: input.trustTier, trustTierChangedAt: new Date() },
      });
      await audit(db, admin, 'user.trust_changed', {
        objectType: 'user',
        objectId: id,
        reason: input.reason,
        metadata: { before: before.trustTier, after: input.trustTier },
      });
    });
    return this.userView(await this.userRow(id));
  }

  /** One value, for one open case that this person works on, with a trace. */
  reveal(admin: AdminContext, id: string, input: z.infer<typeof revealInput>) {
    return this.prisma.$transaction(async (db) => {
      const user = await db.user.findUnique({ where: { id } });
      if (!user) throw notFound();
      const cases = await this.openCases(admin, id, db);
      if (!cases.some((c) => c.id === input.caseId && c.isMine))
        throw new Problem(
          409,
          'CASE_REQUIRED',
          'Take an open case about this account first',
        );
      const data =
        input.field === 'PHONE' ? user.phoneCiphertext : user.emailCiphertext;
      if (!data)
        throw new Problem(409, 'NO_VALUE', 'The account has no such detail');
      // Written first: without the trace nothing is shown.
      await audit(db, admin, 'user.detail_revealed', {
        objectType: 'user',
        objectId: id,
        reason: input.reason,
        metadata: { field: input.field, caseId: input.caseId },
      });
      return {
        field: input.field,
        value: decryptField(data, this.config.FIELD_ENCRYPTION_KEY),
        expiresAt: new Date(Date.now() + REVEAL_MS).toISOString(),
      };
    });
  }

  // ---------- Fraud ----------

  riskAccounts(filter: { trustTier?: TrustTier }, paging: Paging) {
    return pageOf(
      this.cursors,
      filter,
      paging,
      async ({ skip, take }) => {
        const scores = await this.prisma.riskSignal.groupBy({
          by: ['userId'],
          where: { user: filter },
          _sum: { score: true },
          orderBy: [{ _sum: { score: 'desc' } }, { userId: 'asc' }],
          skip,
          take,
        });
        const users = await this.prisma.user.findMany({
          where: { id: { in: scores.map((s) => s.userId) } },
          include: {
            ...userInclude,
            riskSignals: { orderBy: { createdAt: 'desc' }, take: 10 },
          },
        });
        const byId = new Map(users.map((u) => [u.id, u]));
        return scores.flatMap((s) => {
          const user = byId.get(s.userId);
          return user ? [{ user, score: s._sum.score ?? 0 }] : [];
        });
      },
      ({ user, score }) =>
        compact({
          userId: user.id,
          displayName: displayName(user),
          status: user.status,
          trustTier: user.trustTier,
          score,
          signals: user.riskSignals.map((s) => ({
            kind: s.kind,
            score: s.score,
            createdAt: s.createdAt.toISOString(),
          })),
        }),
    );
  }

  async limits(db: Db = this.prisma) {
    const rows = await db.abuseLimit.findMany({
      orderBy: [{ key: 'asc' }, { tier: 'asc' }],
    });
    return {
      items: rows.map((l) => ({ tier: l.tier, key: l.key, value: l.value })),
    };
  }

  setLimits(admin: AdminContext, input: z.infer<typeof limitsInput>) {
    return this.prisma.$transaction(async (db) => {
      const before = await this.limits(db);
      for (const { tier, key, value } of input)
        await db.abuseLimit.upsert({
          where: { tier_key: { tier, key } },
          create: { tier, key, value, updatedById: admin.id },
          update: { value, updatedById: admin.id },
        });
      await audit(db, admin, 'limits.updated', {
        objectType: 'abuse_limit',
        metadata: { before: before.items, after: input },
      });
      return this.limits(db);
    });
  }

  // ---------- Consent ----------

  consents(
    filter: { status?: ConsentStatus; purpose?: ConsentPurpose },
    paging: Paging,
  ) {
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.consentRecord.findMany({
          where: filter,
          include: { policy: true },
          orderBy: [{ grantedAt: 'desc' }, { id: 'desc' }],
          ...window,
        }),
      (c) =>
        compact({
          id: c.id,
          userId: c.userId,
          purpose: c.purpose,
          policyVersion: c.policy.version,
          status: c.status,
          source: c.source,
          grantedAt: c.grantedAt.toISOString(),
          withdrawnAt: c.withdrawnAt?.toISOString(),
        }),
    );
  }

  private async userRow(id: string) {
    const row = await this.prisma.user.findUnique({
      where: { id },
      include: userInclude,
    });
    if (!row) throw notFound();
    return row;
  }

  private userView(u: UserRow) {
    return compact({
      id: u.id,
      displayName: displayName(u),
      phoneMasked:
        u.phoneCiphertext &&
        maskPhone(
          decryptField(u.phoneCiphertext, this.config.FIELD_ENCRYPTION_KEY),
        ),
      hasEmail: u.emailCiphertext !== null,
      status: u.status,
      trustTier: u.trustTier,
      createdAt: u.createdAt.toISOString(),
      openReports: u._count.abuseReportsAsReportedUser,
    });
  }

  /** Only the kinds of case this person may work on. */
  private async openCases(
    admin: AdminContext,
    userId: string,
    db: Db = this.prisma,
  ) {
    const [moderation, privacy, verification] = await Promise.all([
      admin.can('moderation.review')
        ? db.moderationCase.findMany({
            where: { subjectUserId: userId, status: OPEN_CASE },
          })
        : [],
      admin.can('privacy.manage')
        ? db.privacyRequest.findMany({
            where: { userId, status: OPEN_PRIVACY },
          })
        : [],
      admin.can('verification.review')
        ? db.verificationRecord.findMany({
            where: {
              status: OPEN_VERIFICATION,
              OR: [{ userId }, { entity: { profile: { userId } } }],
            },
          })
        : [],
    ]);
    return [
      ...moderation.map((c) => ({
        kind: 'MODERATION',
        id: c.id,
        isMine: c.assigneeId === admin.id,
      })),
      ...privacy.map((c) => ({
        kind: 'PRIVACY',
        id: c.id,
        isMine: c.assigneeId === admin.id,
      })),
      ...verification.map((c) => ({
        kind: 'VERIFICATION',
        id: c.id,
        isMine: c.reviewerId === admin.id,
      })),
    ];
  }
}

const displayName = (u: { profiles: { entity: { displayName: string } }[] }) =>
  u.profiles[0]?.entity.displayName;
