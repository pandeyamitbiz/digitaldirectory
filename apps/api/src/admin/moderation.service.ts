import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  CaseSeverity,
  type CaseStatus,
  ReportReason,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import type { AdminContext } from './admin-context.js';
import { badField } from './admin-listing.service.js';
import { audit } from './audit.js';
import { OPEN_CASE } from './case-state.js';
import { type Paging, pageOf } from './paging.js';
import { changeUserStatus } from './people.service.js';
import { historyOf, isOfficial } from './review.js';
import { suspendEntity } from './suspend.js';

type Db = Prisma.TransactionClient;

const HOUR = 60 * 60 * 1000;
/** docs: 02-admin-crm.md, "Review workflows". */
const DUE_HOURS: Record<CaseSeverity, number> = {
  LOW: 72,
  MEDIUM: 72,
  HIGH: 24,
  CRITICAL: 24,
};

export const caseDueAt = (severity: CaseSeverity) =>
  new Date(Date.now() + DUE_HOURS[severity] * HOUR);

export const caseInput = z
  .strictObject({
    userId: uuid.optional(),
    entityId: uuid.optional(),
    severity: z.enum(CaseSeverity),
    reason: z.enum(ReportReason),
    details: z.string().trim().min(3).max(1000),
  })
  .refine((c) => Boolean(c.userId) !== Boolean(c.entityId), {
    path: ['entityId'],
    message: 'Name one account or one listing',
  });
export const caseAction = z.strictObject({
  action: z.enum([
    'TAKE',
    'RELEASE',
    'HIDE_LISTING',
    'RESTRICT_USER',
    'SUSPEND_USER',
    'RESOLVE',
    'DISMISS',
    'APPEAL',
  ]),
  reason: z.string().trim().min(3, 'Say why in a few words').max(500),
  notifyUser: z.boolean().default(false),
});
type CaseAction = z.infer<typeof caseAction>;

const include = {
  assignee: true,
  subjectUser: { include: { profiles: { include: { entity: true } } } },
  subjectEntity: { include: { profile: true } },
  abuseReports: { include: { message: true }, orderBy: { createdAt: 'asc' } },
} satisfies Prisma.ModerationCaseInclude;
type CaseRow = Prisma.ModerationCaseGetPayload<{ include: typeof include }>;

/** Abuse cases. A moderator sees cases that are free or their own. */
@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
  ) {}

  list(
    admin: AdminContext,
    filter: { status?: CaseStatus; severity?: CaseSeverity },
    paging: Paging,
  ) {
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.moderationCase.findMany({
          where: {
            severity: filter.severity,
            status: filter.status ?? OPEN_CASE,
            OR: [{ assigneeId: null }, { assigneeId: admin.id }],
          },
          include,
          orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
          ...window,
        }),
      (row) => ({ ...view(row), history: [] }),
    );
  }

  async get(admin: AdminContext, id: string) {
    const row = await this.load(this.prisma, admin, id);
    return { ...view(row), history: await historyOf(this.prisma, id) };
  }

  /** Opens a case by hand, for a complaint that came by phone or email. */
  async create(admin: AdminContext, input: z.infer<typeof caseInput>) {
    return this.prisma.$transaction(async (db) => {
      const { userId, entityId } = input;
      if (userId && !(await db.user.findUnique({ where: { id: userId } })))
        throw badField('userId', 'Unknown account');
      if (
        entityId &&
        !(await db.directoryEntity.findUnique({ where: { id: entityId } }))
      )
        throw badField('entityId', 'Unknown listing');
      const { id } = await db.moderationCase.create({
        data: {
          subjectUserId: userId,
          subjectEntityId: entityId,
          severity: input.severity,
          dueAt: caseDueAt(input.severity),
          abuseReports: {
            create: {
              reportedUserId: userId,
              entityId,
              reason: input.reason,
              details: input.details,
            },
          },
        },
      });
      await audit(db, admin, 'case.opened', {
        objectType: 'moderation_case',
        objectId: id,
        reason: input.details,
      });
      const row = await this.load(db, admin, id);
      return { ...view(row), history: await historyOf(db, id) };
    });
  }

  async act(admin: AdminContext, id: string, input: CaseAction) {
    await this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM moderation_cases WHERE id = ${id}::uuid FOR UPDATE`;
      const row = await this.load(db, admin, id);
      await this.apply(db, admin, row, input);
      await audit(db, admin, `case.${input.action.toLowerCase()}`, {
        objectType: 'moderation_case',
        objectId: id,
        reason: input.reason,
      });
      const userId = row.subjectUserId ?? row.subjectEntity?.profile?.userId;
      if (input.notifyUser && userId)
        await db.notification.create({
          data: {
            userId,
            templateKey: 'moderation_action',
            data: { caseId: id, action: input.action },
          },
        });
    });
    // Someone who released a case may no longer see it, so this reads without the scope.
    const row = await this.prisma.moderationCase.findUniqueOrThrow({
      where: { id },
      include,
    });
    return { ...view(row), history: await historyOf(this.prisma, id) };
  }

  private async apply(
    db: Db,
    admin: AdminContext,
    row: CaseRow,
    { action, reason }: CaseAction,
  ) {
    const isOpen = OPEN_CASE.in.some((s) => s === row.status);
    const set = (data: Prisma.ModerationCaseUncheckedUpdateInput) =>
      db.moderationCase.update({ where: { id: row.id }, data });
    if (action === 'APPEAL') {
      if (isOpen) throw wrongState('Only a decided case can be appealed');
      await set({
        status: 'APPEALED',
        assigneeId: null,
        closedAt: null,
        dueAt: caseDueAt(row.severity),
      });
      return;
    }
    if (!isOpen) throw wrongState('This case is already decided');
    if (action === 'TAKE') {
      if (row.assigneeId) throw wrongState('This case is already taken');
      if (await this.decidedBefore(db, admin, row.id))
        throw new Problem(
          409,
          'SECOND_PERSON_REQUIRED',
          'You decided this case, so someone else must hear the appeal',
        );
      await set({ status: 'IN_PROGRESS', assigneeId: admin.id });
      return;
    }
    if (row.assigneeId !== admin.id) throw wrongState('Take the case first');
    switch (action) {
      case 'RELEASE':
        await set({ status: 'OPEN', assigneeId: null });
        break;
      case 'HIDE_LISTING':
        await this.hide(db, admin, row, reason);
        break;
      case 'RESTRICT_USER':
      case 'SUSPEND_USER': {
        const userId = row.subjectUserId ?? row.subjectEntity?.profile?.userId;
        if (!userId) throw wrongState('This case is not about an account');
        if (!admin.can('user.restrict'))
          throw new Problem(
            403,
            'NOT_PERMITTED',
            'Your role does not allow this',
          );
        await changeUserStatus(
          db,
          admin,
          userId,
          action === 'SUSPEND_USER' ? 'SUSPEND' : 'RESTRICT',
          reason,
        );
        break;
      }
      case 'RESOLVE':
      case 'DISMISS':
        await set({
          status: action === 'RESOLVE' ? 'ACTIONED' : 'DISMISSED',
          resolution: reason,
          closedAt: new Date(),
        });
        if (action === 'DISMISS')
          await this.unhidePerson(db, admin, row, reason);
    }
  }

  private async hide(
    db: Db,
    admin: AdminContext,
    row: CaseRow,
    reason: string,
  ) {
    if (!row.subjectEntityId)
      throw wrongState('This case is not about a listing');
    await db.$queryRaw`SELECT 1 FROM directory_entities WHERE id = ${row.subjectEntityId}::uuid FOR UPDATE`;
    const entity = await db.directoryEntity.findUniqueOrThrow({
      where: { id: row.subjectEntityId },
      include: { source: true, emergencyListing: true },
    });
    // A false report must not be able to take 112 away from everyone.
    if (isOfficial(entity))
      throw new Problem(
        409,
        'OFFICIAL_RECORD',
        'Someone who publishes official records must suspend this one',
      );
    if (entity.status !== 'PUBLISHED')
      throw wrongState('The listing is not public');
    await suspendEntity(db, admin, entity.id, reason);
  }

  /** A profile hidden by a report comes back when the report was wrong, if the person still wants to be found. */
  private async unhidePerson(
    db: Db,
    admin: AdminContext,
    row: CaseRow,
    reason: string,
  ) {
    const entity = row.subjectEntity;
    if (entity?.type !== 'PROFILE' || entity.status !== 'SUSPENDED') return;
    await db.directoryEntity.update({
      where: { id: entity.id },
      data: {
        status: entity.isDiscoverable ? 'PUBLISHED' : 'DRAFT',
        version: { increment: 1 },
      },
    });
    await audit(db, admin, 'entity.restored', {
      objectType: 'directory_entity',
      objectId: entity.id,
      reason,
    });
    await enqueueEntityChanged(db, entity.id);
  }

  private async decidedBefore(db: Db, admin: AdminContext, id: string) {
    return Boolean(
      await db.auditLog.findFirst({
        where: {
          objectId: id,
          actorId: admin.id,
          action: { in: ['case.resolve', 'case.dismiss'] },
        },
      }),
    );
  }

  private async load(db: Db, admin: AdminContext, id: string) {
    const row = await db.moderationCase.findFirst({
      where: { id, OR: [{ assigneeId: null }, { assigneeId: admin.id }] },
      include,
    });
    if (!row) throw notFound();
    return row;
  }
}

export const wrongState = (title: string) =>
  new Problem(409, 'WRONG_STATE', title);

const view = (c: CaseRow) =>
  compact({
    id: c.id,
    status: c.status,
    severity: c.severity,
    dueAt: c.dueAt.toISOString(),
    createdAt: c.createdAt.toISOString(),
    assignee: c.assignee?.fullName,
    assigneeId: c.assigneeId,
    resolution: c.resolution,
    subjectKind: c.subjectEntityId ? 'LISTING' : 'ACCOUNT',
    subjectType: c.subjectEntity?.type,
    subjectStatus: c.subjectEntity?.status ?? c.subjectUser?.status,
    subject: compact({
      id: c.subjectEntityId ?? c.subjectUserId,
      displayName:
        c.subjectEntity?.displayName ??
        c.subjectUser?.profiles[0]?.entity.displayName ??
        'Account without a profile',
    }),
    // Only what was reported. The rest of a conversation stays private.
    reports: c.abuseReports.map((r) =>
      compact({
        id: r.id,
        reason: r.reason,
        status: c.status,
        details: r.details,
        message: r.message?.body,
        createdAt: r.createdAt.toISOString(),
      }),
    ),
  });
