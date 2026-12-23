import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { DAY_MS } from '../account/limits.js';
import type { UserContext } from '../account/user-context.js';
import { OPEN_CASE } from '../admin/case-state.js';
import { caseDueAt } from '../admin/moderation.service.js';
import { badField, notFound, tryAfter } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import type { Prisma } from '../generated/prisma/client.js';
import { type CaseSeverity, ReportReason } from '../generated/prisma/enums.js';
import { visibleTo } from '../people/visible.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import { mayRead } from './conversation-access.js';
import { disconnect, knownPerson, lockPair } from './relations.js';

type Db = Prisma.TransactionClient;

const REPORTS_PER_DAY = 20;
const SEVERITY: Record<ReportReason, CaseSeverity> = {
  CHILD_SAFETY: 'CRITICAL',
  HARASSMENT: 'HIGH',
  FRAUD: 'HIGH',
  IMPERSONATION: 'HIGH',
  PRIVACY: 'HIGH',
  MALICIOUS_LINK: 'HIGH',
  SPAM: 'MEDIUM',
  OTHER: 'MEDIUM',
  WRONG_INFORMATION: 'LOW',
};
const RANK: CaseSeverity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export const reportInput = z
  .strictObject({
    entityId: uuid.optional(),
    userRequestId: uuid.optional(),
    messageId: uuid.optional(),
    reason: z.enum(ReportReason),
    details: z.string().trim().max(1000).optional(),
    alsoBlock: z.boolean().default(false),
  })
  .refine(
    (r) =>
      [r.entityId, r.userRequestId, r.messageId].filter(Boolean).length === 1,
    { path: ['entityId'], message: 'Name one thing to report' },
  );
type ReportInput = z.infer<typeof reportInput>;

interface Subject {
  entityId?: string;
  userId?: string;
  messageId?: string;
  /** What the moderator needs to see and the report itself does not hold. */
  quote?: string;
}

/** Blocking and reporting. */
@Injectable()
export class SafetyService {
  constructor(private readonly prisma: PrismaService) {}

  async block(user: UserContext, entityId: string) {
    await this.prisma.$transaction(async (db) =>
      blockUser(db, user.id, await knownPerson(db, user.id, entityId)),
    );
  }

  async unblock(user: UserContext, entityId: string) {
    const { count } = await this.prisma.blockedUser.deleteMany({
      where: {
        blockerId: user.id,
        blocked: { profiles: { some: { entityId } } },
      },
    });
    if (!count) throw notFound();
  }

  async blocked(user: UserContext) {
    const rows = await this.prisma.blockedUser.findMany({
      where: { blockerId: user.id, blocked: { profiles: { some: {} } } },
      include: {
        blocked: {
          include: {
            profiles: { include: { entity: true }, orderBy: { type: 'asc' } },
            contactRequestsAsRecipientUser: {
              where: { requesterId: user.id },
              include: { targetEntity: true },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return {
      items: rows.map((b) => {
        // The profile this person knows them by, never a second one they keep apart.
        const known =
          b.blocked.contactRequestsAsRecipientUser[0]?.targetEntity ??
          b.blocked.profiles.find((p) => p.entity.isDiscoverable)?.entity ??
          b.blocked.profiles[0]!.entity;
        return {
          id: known.id,
          displayName: known.displayName,
          blockedAt: b.createdAt.toISOString(),
        };
      }),
    };
  }

  async report(user: UserContext, input: ReportInput) {
    return this.prisma.$transaction(async (db) => {
      const subject = await this.subject(db, user, input);
      return report(db, user, subject, input);
    });
  }

  async reports(user: UserContext) {
    const rows = await this.prisma.abuseReport.findMany({
      where: { reporterId: user.id },
      include: { case: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
    return { items: rows.map(reportView) };
  }

  private async subject(
    db: Db,
    user: UserContext,
    input: ReportInput,
  ): Promise<Subject> {
    if (input.messageId) {
      const message = await db.message.findFirst({
        where: {
          id: input.messageId,
          conversation: mayRead(user.id),
        },
      });
      if (!message) throw notFound();
      if (message.senderId === user.id)
        throw badField('messageId', 'This is your own message');
      return { messageId: message.id, userId: message.senderId };
    }
    if (input.userRequestId) {
      const request = await db.contactRequest.findFirst({
        where: {
          id: input.userRequestId,
          OR: [
            { requesterId: user.id },
            { recipientUserId: user.id },
            { conversation: mayRead(user.id) },
          ],
        },
      });
      if (!request) throw notFound();
      return request.requesterId === user.id
        ? request.recipientUserId
          ? { userId: request.recipientUserId }
          : { entityId: request.targetEntityId }
        : { userId: request.requesterId, quote: request.message ?? undefined };
    }
    const entity = await db.directoryEntity.findFirst({
      where: { AND: [visibleTo(user.id), { id: input.entityId }] },
      include: { profile: true },
    });
    if (!entity) throw notFound();
    if (entity.profile?.userId === user.id)
      throw badField('entityId', 'This is your own profile');
    return { entityId: entity.id, userId: entity.profile?.userId };
  }
}

/** Adds a report to the open case about the same subject, or opens one. */
export async function report(
  db: Db,
  user: UserContext,
  subject: Subject,
  input: Pick<ReportInput, 'reason' | 'details' | 'alsoBlock'>,
) {
  await db.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
  const recent = await db.abuseReport.findMany({
    where: {
      reporterId: user.id,
      createdAt: { gt: new Date(Date.now() - DAY_MS) },
    },
    orderBy: { createdAt: 'asc' },
    select: { createdAt: true },
  });
  if (recent.length >= REPORTS_PER_DAY)
    throw tryAfter(
      'RATE_LIMITED',
      'Too many reports today',
      new Date(recent[0]!.createdAt.getTime() + DAY_MS),
    );

  const severity = SEVERITY[input.reason];
  const about = subject.entityId
    ? { subjectEntityId: subject.entityId }
    : { subjectUserId: subject.userId };
  const open = await db.moderationCase.findFirst({
    where: { ...about, status: OPEN_CASE },
    orderBy: { createdAt: 'asc' },
  });
  const dueAt = caseDueAt(severity);
  if (open && RANK.indexOf(severity) > RANK.indexOf(open.severity))
    await db.moderationCase.update({
      where: { id: open.id },
      data: { severity, dueAt: dueAt < open.dueAt ? dueAt : open.dueAt },
    });
  const caseId =
    open?.id ??
    (await db.moderationCase.create({ data: { ...about, severity, dueAt } }))
      .id;
  const created = await db.abuseReport.create({
    data: {
      reporterId: user.id,
      reportedUserId: subject.userId,
      entityId: subject.entityId,
      messageId: subject.messageId,
      caseId,
      reason: input.reason,
      details:
        [input.details, subject.quote && `Request text: "${subject.quote}"`]
          .filter(Boolean)
          .join('\n')
          .slice(0, 1000) || undefined,
    },
    include: { case: true },
  });
  if (input.reason === 'CHILD_SAFETY' && subject.entityId && subject.userId)
    await hideUntilReview(db, subject.entityId, caseId);
  if (input.alsoBlock && subject.userId)
    await blockUser(db, user.id, subject.userId);
  return reportView(created);
}

/** A profile that may belong to a child is hidden first and checked second. (PRD SEC-008) */
async function hideUntilReview(db: Db, entityId: string, caseId: string) {
  const { count } = await db.directoryEntity.updateMany({
    where: { id: entityId, type: 'PROFILE', status: 'PUBLISHED' },
    data: { status: 'SUSPENDED', version: { increment: 1 } },
  });
  if (!count) return;
  await enqueueEntityChanged(db, entityId);
  await db.auditLog.create({
    data: {
      actorType: 'SYSTEM',
      action: 'entity.suspended',
      objectType: 'directory_entity',
      objectId: entityId,
      reason: 'Reported as a child. Hidden until a moderator decides.',
      metadata: { caseId },
    },
  });
}

/** Ends everything between two people. The other side is not told. */
export async function blockUser(
  db: Db,
  blockerId: string,
  blockedId: string,
): Promise<void> {
  await lockPair(db, blockerId, blockedId);
  await db.blockedUser.createMany({
    data: [{ blockerId, blockedId }],
    skipDuplicates: true,
  });
  await disconnect(db, blockerId, blockedId);
  const now = new Date();
  await db.contactRequest.updateMany({
    where: {
      requesterId: blockedId,
      recipientUserId: blockerId,
      status: 'PENDING',
    },
    data: { status: 'REJECTED', respondedAt: now },
  });
  await db.contactRequest.updateMany({
    where: {
      requesterId: blockerId,
      recipientUserId: blockedId,
      status: 'PENDING',
    },
    data: { status: 'WITHDRAWN', respondedAt: now },
  });
}

const reportView = (
  r: Prisma.AbuseReportGetPayload<{ include: { case: true } }>,
) => ({
  id: r.id,
  reason: r.reason,
  status: r.case?.status ?? ('CLOSED' as const),
  createdAt: r.createdAt.toISOString(),
});
