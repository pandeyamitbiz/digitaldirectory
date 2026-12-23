import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { settleClaimState } from '../business/claim-state.js';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { CONFIG, type AppEnv } from '../config.js';
import {
  notify,
  notifyListingOwners,
} from '../contact/notification.service.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import type {
  ReviewStatus,
  VerificationStatus,
  VerificationType,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import type { AdminContext } from './admin-context.js';
import { badField } from './admin-listing.service.js';
import { audit } from './audit.js';
import { OPEN_CLAIM, OPEN_VERIFICATION } from './case-state.js';
import { wrongState } from './moderation.service.js';
import { type Paging, pageOf } from './paging.js';
import { historyOf } from './review.js';
import { decryptField } from './secrets.js';

type Db = Prisma.TransactionClient;

const reason = z.string().trim().min(3, 'Say why in a few words').max(500);
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export const verificationInput = z.strictObject({
  entityId: uuid,
  type: z.enum(['BUSINESS', 'CREDENTIAL']),
  scope: z.string().trim().min(3).max(300),
});
export const verificationDecision = z.discriminatedUnion('decision', [
  z.strictObject({ decision: z.literal('TAKE'), reason }),
  z.strictObject({
    decision: z.literal('VERIFY'),
    reason,
    method: z.string().trim().min(3, 'Say how you checked it').max(200),
    expiresAt: z.iso.datetime({ offset: true }).optional(),
  }),
  z.strictObject({ decision: z.literal('REJECT'), reason }),
  z.strictObject({ decision: z.literal('REVOKE'), reason }),
]);
export const claimDecision = z.strictObject({
  decision: z.enum(['APPROVE', 'REJECT']),
  reason,
});

const include = {
  entity: true,
  user: { include: { profiles: { include: { entity: true } } } },
  reviewer: true,
} satisfies Prisma.VerificationRecordInclude;
type Row = Prisma.VerificationRecordGetPayload<{ include: typeof include }>;

const claimInclude = {
  organization: { include: { entity: true } },
  claimant: { include: { profiles: { include: { entity: true } } } },
} satisfies Prisma.BusinessClaimInclude;
type ClaimRow = Prisma.BusinessClaimGetPayload<{
  include: typeof claimInclude;
}>;

/** Badges and ownership. An officer sees records that are free or their own. */
@Injectable()
export class VerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  list(
    admin: AdminContext,
    filter: { status?: VerificationStatus; type?: VerificationType },
    paging: Paging,
  ) {
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.verificationRecord.findMany({
          where: {
            type: filter.type,
            status: filter.status ?? OPEN_VERIFICATION,
            OR: mine(admin),
          },
          include,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          ...window,
        }),
      view,
    );
  }

  async get(admin: AdminContext, id: string) {
    const row = await this.load(this.prisma, admin, id);
    return { ...view(row), history: await historyOf(this.prisma, id) };
  }

  async create(admin: AdminContext, input: z.infer<typeof verificationInput>) {
    const id = await this.prisma.$transaction(async (db) => {
      const entity = await db.directoryEntity.findUnique({
        where: { id: input.entityId },
      });
      if (entity?.type !== 'ORGANIZATION')
        throw badField('entityId', 'Choose a business or institution');
      const { id } = await db.verificationRecord.create({
        data: { ...input, method: 'pending' },
      });
      await audit(db, admin, 'verification.opened', {
        objectType: 'verification_record',
        objectId: id,
        reason: input.scope,
      });
      return id;
    });
    return this.get(admin, id);
  }

  async decide(
    admin: AdminContext,
    id: string,
    input: z.infer<typeof verificationDecision>,
  ) {
    await this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM verification_records WHERE id = ${id}::uuid FOR UPDATE`;
      const row = await this.load(db, admin, id);
      const isOpen = OPEN_VERIFICATION.in.some((s) => s === row.status);
      if (isOpen === (input.decision === 'REVOKE'))
        throw wrongState(
          isOpen ? 'Nothing is verified yet' : 'This is already decided',
        );
      if (input.decision === 'REVOKE' && row.status !== 'VERIFIED')
        throw wrongState('Only a verified record can be revoked');
      const now = new Date();
      const expiresAt =
        input.decision === 'VERIFY'
          ? new Date(input.expiresAt ?? now.getTime() + YEAR_MS)
          : undefined;
      if (expiresAt && expiresAt <= now)
        throw badField('expiresAt', 'Choose a date in the future');
      await db.verificationRecord.update({
        where: { id },
        data: {
          reviewerId: admin.id,
          ...(input.decision === 'TAKE'
            ? { status: 'IN_REVIEW' }
            : { decisionReason: input.reason }),
          ...(input.decision === 'VERIFY'
            ? {
                status: 'VERIFIED',
                method: input.method,
                verifiedAt: now,
                expiresAt,
              }
            : {}),
          ...(input.decision === 'REJECT' ? { status: 'REJECTED' } : {}),
          ...(input.decision === 'REVOKE' ? { status: 'REVOKED' } : {}),
        },
      });
      await audit(db, admin, `verification.${input.decision.toLowerCase()}`, {
        objectType: 'verification_record',
        objectId: id,
        reason: input.reason,
      });
      // The badge is part of the search copy.
      if (row.entityId) {
        await enqueueEntityChanged(db, row.entityId);
        if (input.decision !== 'TAKE')
          await notifyListingOwners(db, row.entityId, 'verification_decided');
      }
    });
    return this.get(admin, id);
  }

  claims(filter: { status?: ReviewStatus }, paging: Paging) {
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.businessClaim.findMany({
          where: { status: filter.status ?? OPEN_CLAIM },
          include: claimInclude,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          ...window,
        }),
      claimView,
    );
  }

  /** Approving gives the claimant the owner role of the listing. */
  decideClaim(
    admin: AdminContext,
    id: string,
    input: z.infer<typeof claimDecision>,
  ) {
    return this.prisma.$transaction(async (db) => {
      const found = await db.businessClaim.findUnique({ where: { id } });
      if (!found) throw notFound();
      const { organizationId, claimantId } = found;
      // Two claims on one business must not both win.
      await db.$queryRaw`SELECT 1 FROM organizations WHERE entity_id = ${organizationId}::uuid FOR UPDATE`;
      const claim = await db.businessClaim.findUniqueOrThrow({
        where: { id },
        include: claimInclude,
      });
      if (!OPEN_CLAIM.in.some((s) => s === claim.status))
        throw wrongState('This claim is already decided');
      const approved = input.decision === 'APPROVE';
      if (approved) {
        if (claim.organization.claimState === 'CLAIMED')
          throw new Problem(
            409,
            'ALREADY_CLAIMED',
            'This business already has an owner',
          );
        if (claim.claimant.status !== 'ACTIVE')
          throw wrongState('The account of the claimant is not active');
        const member = { role: 'OWNER', status: 'ACTIVE' } as const;
        await db.organizationMember.upsert({
          where: {
            organizationId_userId: { organizationId, userId: claimantId },
          },
          create: { organizationId, userId: claimantId, ...member },
          update: member,
        });
      }
      await db.businessClaim.update({
        where: { id },
        data: {
          status: approved ? 'APPROVED' : 'REJECTED',
          decisionNote: input.reason,
          decidedAt: new Date(),
        },
      });
      if (approved) {
        await db.organization.update({
          where: { entityId: organizationId },
          data: { claimState: 'CLAIMED' },
        });
        // Search shows whether customers can write to a business.
        await enqueueEntityChanged(db, organizationId);
      } else await settleClaimState(db, organizationId);
      await notify(db, claimantId, 'claim_decided', '/account/businesses');
      await audit(db, admin, approved ? 'claim.approved' : 'claim.rejected', {
        objectType: 'business_claim',
        objectId: id,
        reason: input.reason,
        metadata: { organizationId },
      });
      return claimView(
        await db.businessClaim.findUniqueOrThrow({
          where: { id },
          include: claimInclude,
        }),
      );
    });
  }

  // ---------- What people sent ----------

  /** Only for the officer who took the record, and only while it is open. Each look is logged. */
  async evidence(admin: AdminContext, id: string) {
    const row = await this.load(this.prisma, admin, id);
    if (row.reviewerId !== admin.id || row.status !== 'IN_REVIEW')
      throw wrongState('Take this verification first');
    return this.read(admin, 'verification_record', id, row.proofCiphertext);
  }

  async claimEvidence(admin: AdminContext, id: string) {
    const claim = await this.prisma.businessClaim.findUnique({ where: { id } });
    if (!claim) throw notFound();
    if (!OPEN_CLAIM.in.some((s) => s === claim.status))
      throw wrongState('This claim is already decided');
    return this.read(admin, 'business_claim', id, claim.proofCiphertext);
  }

  private async read(
    admin: AdminContext,
    objectType: string,
    objectId: string,
    data: Uint8Array | null,
  ) {
    if (!data) throw notFound();
    await audit(this.prisma, admin, 'evidence.viewed', {
      objectType,
      objectId,
    });
    return JSON.parse(
      decryptField(data, this.config.FIELD_ENCRYPTION_KEY),
    ) as Record<string, string>;
  }

  private async load(db: Db, admin: AdminContext, id: string) {
    const row = await db.verificationRecord.findFirst({
      where: { id, OR: mine(admin) },
      include,
    });
    if (!row) throw notFound();
    return row;
  }
}

/** A finished record stays visible, so a wrong badge can be revoked by anyone in the role. */
const mine = (admin: AdminContext) =>
  [
    { reviewerId: null },
    { reviewerId: admin.id },
    { status: { notIn: OPEN_VERIFICATION.in } },
  ] satisfies Prisma.VerificationRecordWhereInput[];

const view = (v: Row) =>
  compact({
    id: v.id,
    type: v.type,
    scope: v.scope,
    status: v.status,
    method: v.method === 'pending' ? undefined : v.method,
    reviewer: v.reviewer?.fullName,
    reviewerId: v.reviewerId,
    decisionReason: v.decisionReason,
    verifiedAt: v.verifiedAt?.toISOString(),
    expiresAt: v.expiresAt?.toISOString(),
    submittedAt: v.createdAt.toISOString(),
    evidenceCount: v.proofCiphertext ? 1 : 0,
    subject: compact({
      id: v.entityId ?? v.userId,
      displayName:
        v.entity?.displayName ??
        v.user?.profiles[0]?.entity.displayName ??
        'Account without a profile',
    }),
  });

const claimView = (c: ClaimRow) =>
  compact({
    id: c.id,
    organizationId: c.organizationId,
    organizationName: c.organization.entity.displayName,
    claimantId: c.claimantId,
    hasEvidence: c.proofCiphertext !== null,
    claimantName: c.claimant.profiles[0]?.entity.displayName,
    status: c.status,
    decisionNote: c.decisionNote,
    createdAt: c.createdAt.toISOString(),
  });
