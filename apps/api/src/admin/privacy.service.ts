import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  type PrivacyRequestStatus,
  PrivacyRequestType,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AdminContext } from './admin-context.js';
import { badField } from './admin-listing.service.js';
import { audit } from './audit.js';
import { OPEN_CASE, OPEN_PRIVACY } from './case-state.js';
import { wrongState } from './moderation.service.js';
import { type Paging, pageOf } from './paging.js';
import { historyOf } from './review.js';

type Db = Prisma.TransactionClient;

/** docs: 02-admin-crm.md. The law allows 90 days for a grievance. */
const DUE_MS = 30 * 24 * 60 * 60 * 1000;

export const privacyInput = z.strictObject({
  type: z.enum(PrivacyRequestType),
  userId: uuid.optional(),
  details: z.string().trim().min(3).max(2000),
});
export const privacyDecision = z.strictObject({
  decision: z.enum(['TAKE', 'IDENTITY_CONFIRMED', 'COMPLETE', 'REJECT']),
  reason: z.string().trim().min(3, 'Say what was done').max(2000),
});

const include = {
  assignee: true,
  user: { include: { profiles: { include: { entity: true } } } },
} satisfies Prisma.PrivacyRequestInclude;
type Row = Prisma.PrivacyRequestGetPayload<{ include: typeof include }>;

@Injectable()
export class PrivacyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
  ) {}

  list(
    filter: { status?: PrivacyRequestStatus; type?: PrivacyRequestType },
    paging: Paging,
  ) {
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.privacyRequest.findMany({
          where: { type: filter.type, status: filter.status ?? OPEN_PRIVACY },
          include,
          orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
          ...window,
        }),
      view,
    );
  }

  async get(id: string) {
    const row = await this.load(this.prisma, id);
    return { ...view(row), history: await historyOf(this.prisma, id) };
  }

  /** For a request that came by letter, phone or email. */
  async create(admin: AdminContext, input: z.infer<typeof privacyInput>) {
    const id = await this.prisma.$transaction(async (db) => {
      if (
        input.userId &&
        !(await db.user.findUnique({ where: { id: input.userId } }))
      )
        throw badField('userId', 'Unknown account');
      const { id } = await db.privacyRequest.create({
        data: { ...input, dueAt: new Date(Date.now() + DUE_MS) },
      });
      await audit(db, admin, 'privacy.opened', {
        objectType: 'privacy_request',
        objectId: id,
      });
      return id;
    });
    return this.get(id);
  }

  /** Taken, then identity confirmed, then done. Nothing is done for a stranger. */
  async decide(
    admin: AdminContext,
    id: string,
    { decision, reason }: z.infer<typeof privacyDecision>,
  ) {
    await this.prisma.$transaction(
      async (db) => {
        await db.$queryRaw`SELECT 1 FROM privacy_requests WHERE id = ${id}::uuid FOR UPDATE`;
        const row = await this.load(db, id);
        if (!OPEN_PRIVACY.in.some((s) => s === row.status))
          throw wrongState('This request is already closed');
        if (decision !== 'TAKE' && row.assigneeId !== admin.id)
          throw wrongState('Take the request first');
        const set = (data: Prisma.PrivacyRequestUncheckedUpdateInput) =>
          db.privacyRequest.update({ where: { id }, data });
        switch (decision) {
          case 'TAKE':
            if (row.assigneeId === admin.id)
              throw wrongState('You already have this request');
            await set({
              assigneeId: admin.id,
              ...(row.status === 'RECEIVED'
                ? { status: 'IDENTITY_CHECK' }
                : {}),
            });
            break;
          case 'IDENTITY_CONFIRMED':
            if (row.status !== 'IDENTITY_CHECK')
              throw wrongState('The identity is already confirmed');
            await set({ status: 'IN_PROGRESS' });
            break;
          case 'COMPLETE':
            if (row.status !== 'IN_PROGRESS')
              throw wrongState('Confirm the identity first');
            if (row.type === 'ERASURE' && row.userId)
              await eraseAccount(db, admin, row.userId, id);
            await set({
              status: 'COMPLETED',
              resolution: reason,
              completedAt: new Date(),
            });
            break;
          case 'REJECT':
            await set({
              status: 'REJECTED',
              resolution: reason,
              completedAt: new Date(),
            });
        }
        await audit(db, admin, `privacy.${decision.toLowerCase()}`, {
          objectType: 'privacy_request',
          objectId: id,
          reason,
        });
      },
      { timeout: 60_000 },
    );
    return this.get(id);
  }

  private async load(db: Db, id: string) {
    const row = await db.privacyRequest.findUnique({ where: { id }, include });
    if (!row) throw notFound();
    return row;
  }
}

/**
 * Removes what identifies a person and cannot be undone. The empty account row
 * stays, because payments and cases point to it. Messages named in a report stay
 * with that report.
 */
async function eraseAccount(
  db: Db,
  admin: AdminContext,
  userId: string,
  requestId: string,
) {
  await db.$queryRaw`SELECT 1 FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  const openCases = await db.moderationCase.count({
    where: {
      status: OPEN_CASE,
      OR: [
        { subjectUserId: userId },
        { subjectEntity: { profile: { userId } } },
      ],
    },
  });
  if (openCases)
    throw new Problem(
      409,
      'OPEN_CASE',
      'An abuse case about this account is open. Close it first',
    );
  await db.userSession.deleteMany({ where: { userId } });
  await db.userCredential.deleteMany({ where: { userId } });
  await db.notification.deleteMany({ where: { userId } });
  await db.riskSignal.deleteMany({ where: { userId } });
  await db.contactGroup.deleteMany({ where: { ownerId: userId } });
  await db.contactPermission.deleteMany({
    where: { OR: [{ grantorId: userId }, { granteeId: userId }] },
  });
  await db.message.deleteMany({
    where: { senderId: userId, abuseReports: { none: {} } },
  });
  await db.contactRequest.updateMany({
    where: { requesterId: userId },
    data: { message: null },
  });
  await db.verificationRecord.deleteMany({ where: { userId } });
  // Takes the profile, its fields and its contact channels along.
  await db.directoryEntity.deleteMany({ where: { profile: { userId } } });
  const now = new Date();
  await db.consentRecord.updateMany({
    where: { userId, status: 'GRANTED' },
    data: { status: 'WITHDRAWN', withdrawnAt: now },
  });
  await db.user.update({
    where: { id: userId },
    data: {
      phoneCiphertext: null,
      phoneHash: null,
      emailCiphertext: null,
      emailHash: null,
      homeLocationId: null,
      status: 'DELETED',
      deletedAt: now,
    },
  });
  await audit(db, admin, 'user.erased', {
    objectType: 'user',
    objectId: userId,
    metadata: { requestId },
  });
}

const view = (r: Row) =>
  compact({
    id: r.id,
    type: r.type,
    status: r.status,
    details: r.details,
    userId: r.userId,
    userName: r.user?.profiles[0]?.entity.displayName,
    assignee: r.assignee?.fullName,
    assigneeId: r.assigneeId,
    createdAt: r.createdAt.toISOString(),
    dueAt: r.dueAt.toISOString(),
    resolution: r.resolution,
  });
