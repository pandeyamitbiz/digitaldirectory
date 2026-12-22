import { Injectable } from '@nestjs/common';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { compact } from '../discovery/entity-view.js';
import { Prisma } from '../generated/prisma/client.js';
import type { EntityStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import type { AdminContext } from './admin-context.js';
import { badField, escapeLike } from './admin-listing.service.js';
import { forbidden } from './admin.guard.js';
import { audit } from './audit.js';
import type { ResponsibilityInput } from './listing-input.js';
import {
  ACTION,
  BLOCK_TITLES,
  type Decision,
  DECISIONS,
  historyOf,
  losesOfficialSource,
  nextReview,
  publishBlocks,
  type ReviewSubject,
} from './review.js';
import type { Permission } from './roles.js';

type Db = Prisma.TransactionClient;

const include = {
  source: true,
  category: true,
  department: { include: { entity: true } },
  designation: { include: { entity: true } },
  jurisdiction: { include: { location: true } },
  escalationSteps: {
    orderBy: { level: 'asc' },
    include: { designation: { include: { entity: true } } },
  },
} satisfies Prisma.ResponsibilityInclude;

type Row = Prisma.ResponsibilityGetPayload<{ include: typeof include }>;

export interface ResponsibilityFilter {
  departmentId?: string;
  status?: EntityStatus;
  dueForReview?: boolean;
  q?: string;
  cursor?: string;
  limit: number;
}

/** A duty follows the rules of the government office it belongs to. */
const subject = (row: Row): ReviewSubject => ({
  id: row.id,
  type: 'DEPARTMENT',
  source: row.source,
  emergencyListing: null,
});

/** Which office answers for which problem, where, and whom to turn to next. */
@Injectable()
export class AdminResponsibilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
  ) {}

  async list(
    admin: AdminContext,
    { cursor, limit, ...filter }: ResponsibilityFilter,
  ) {
    const offset = this.cursors.decode(cursor, filter);
    const pattern = filter.q
      ? { contains: escapeLike(filter.q), mode: 'insensitive' as const }
      : undefined;
    const rows = await this.prisma.responsibility.findMany({
      where: {
        AND: [
          { department: { entity: admin.entityScope('listing.view') } },
          { departmentId: filter.departmentId, status: filter.status },
          filter.dueForReview
            ? { status: 'PUBLISHED', nextReviewAt: { lte: new Date() } }
            : {},
          pattern
            ? {
                OR: [
                  { title: pattern },
                  { titleHi: pattern },
                  { department: { entity: { displayName: pattern } } },
                ],
              }
            : {},
        ],
      },
      include,
      orderBy: filter.dueForReview
        ? [{ nextReviewAt: 'asc' }, { id: 'asc' }]
        : [{ updatedAt: 'desc' }, { id: 'asc' }],
      skip: offset,
      take: limit + 1,
    });
    return compact({
      items: rows.slice(0, limit).map(view),
      nextCursor:
        rows.length > limit
          ? this.cursors.encode(offset + limit, filter)
          : undefined,
    });
  }

  async get(admin: AdminContext, id: string) {
    const row = await this.load(this.prisma, admin, 'listing.view', id);
    const [blocks, history] = await Promise.all([
      publishBlocks(this.prisma, subject(row), admin.id),
      historyOf(this.prisma, id),
    ]);
    return { ...view(row), publishBlocks: blocks, history };
  }

  async create(admin: AdminContext, input: ResponsibilityInput) {
    const id = await this.prisma.$transaction(async (db) => {
      const { id } = await db.responsibility.create({
        data: { ...(await this.data(db, input)), status: 'PENDING_REVIEW' },
      });
      await this.writeEscalation(db, id, input);
      // Reads back through the scope, so nobody can create outside their own area.
      await this.load(db, admin, 'listing.edit', id);
      await audit(db, admin, ACTION.created, {
        objectType: 'responsibility',
        objectId: id,
      });
      return id;
    });
    return this.get(admin, id);
  }

  async update(
    admin: AdminContext,
    id: string,
    version: number,
    input: ResponsibilityInput,
  ) {
    await this.change(
      admin,
      'listing.edit',
      id,
      version,
      async (db, before) => {
        const source = await db.dataSource.findUnique({
          where: { id: input.sourceId },
        });
        if (losesOfficialSource(before.source, source))
          throw badField('sourceId', 'Keep an official source on this record');
        await db.responsibility.update({
          where: { id },
          data: { ...(await this.data(db, input)), status: 'PENDING_REVIEW' },
        });
        await this.writeEscalation(db, id, input);
        await this.load(db, admin, 'listing.edit', id);
        await audit(db, admin, ACTION.updated, {
          objectType: 'responsibility',
          objectId: id,
          metadata: {
            before: compact({
              status: before.status,
              title: before.title,
              departmentId: before.departmentId,
              procedure: before.procedure,
            }),
          },
        });
      },
    );
    return this.get(admin, id);
  }

  /** Records that this person compared the duty with its source today. */
  async check(admin: AdminContext, id: string, version: number, note: string) {
    const permission = admin.can('listing.edit')
      ? 'listing.edit'
      : 'listing.publish';
    await this.change(admin, permission, id, version, async (db, before) => {
      if (before.status === 'PUBLISHED')
        await db.responsibility.update({
          where: { id },
          data: this.verified(before),
        });
      await audit(db, admin, ACTION.checked, {
        objectType: 'responsibility',
        objectId: id,
        reason: note,
      });
    });
    return this.get(admin, id);
  }

  async decide(
    admin: AdminContext,
    id: string,
    version: number,
    decision: Decision,
    reason: string,
  ) {
    await this.change(
      admin,
      'listing.publish',
      id,
      version,
      async (db, before) => {
        if (decision !== 'PUBLISH') {
          const [status, action] = DECISIONS[decision];
          await db.responsibility.update({ where: { id }, data: { status } });
          await audit(db, admin, action, {
            objectType: 'responsibility',
            objectId: id,
            reason,
          });
          return;
        }
        const [block] = await publishBlocks(db, subject(before), admin.id);
        if (block) throw new Problem(409, block, BLOCK_TITLES[block]);
        await db.responsibility.update({
          where: { id },
          data: { status: 'PUBLISHED', ...this.verified(before) },
        });
        await audit(db, admin, ACTION.published, {
          objectType: 'responsibility',
          objectId: id,
          reason,
        });
      },
    );
    return this.get(admin, id);
  }

  private verified(row: Row) {
    const now = new Date();
    return { lastVerifiedAt: now, nextReviewAt: nextReview(subject(row), now) };
  }

  /** One change on a locked row, refused when the screen was out of date. */
  private async change(
    admin: AdminContext,
    permission: Permission,
    id: string,
    version: number,
    apply: (db: Db, before: Row) => Promise<void>,
  ) {
    await this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM responsibilities WHERE id = ${id}::uuid FOR UPDATE`;
      const before = await this.load(db, admin, permission, id);
      if (before.version !== version)
        throw new Problem(
          409,
          'VERSION_CONFLICT',
          'Someone changed this record. Load it again.',
        );
      await apply(db, before);
      const { departmentId } = await db.responsibility.update({
        where: { id },
        data: { version: { increment: 1 } },
      });
      // Search finds an office by its duties.
      for (const office of new Set([before.departmentId, departmentId]))
        await enqueueEntityChanged(db, office);
    });
  }

  private async load(
    db: Db,
    admin: AdminContext,
    permission: Permission,
    id: string,
  ): Promise<Row> {
    const row = await db.responsibility.findUnique({ where: { id }, include });
    if (!row) throw notFound();
    const inScope = await db.directoryEntity.count({
      where: { AND: [{ id: row.departmentId }, admin.entityScope(permission)] },
    });
    if (!inScope) throw forbidden();
    return row;
  }

  private async data(db: Db, input: ResponsibilityInput) {
    const { locationId, escalation, ...facts } = input;
    const [department, designation, location, category, source, steps] =
      await Promise.all([
        db.department.findUnique({ where: { entityId: input.departmentId } }),
        input.designationId
          ? db.designation.findUnique({
              where: { entityId: input.designationId },
            })
          : undefined,
        db.location.findUnique({ where: { id: locationId } }),
        db.category.findUnique({ where: { id: input.categoryId } }),
        db.dataSource.findUnique({ where: { id: input.sourceId } }),
        db.designation.count({
          where: { entityId: { in: escalation.map((e) => e.designationId) } },
        }),
      ]);
    if (!department) throw badField('departmentId', 'Unknown office');
    if (input.designationId && designation?.departmentId !== input.departmentId)
      throw badField('designationId', 'This post belongs to another office');
    if (!location) throw badField('locationId', 'Unknown place');
    if (category?.kind !== 'RESPONSIBILITY')
      throw badField('categoryId', 'Choose a kind of problem');
    if (!source) throw badField('sourceId', 'Unknown source');
    if (steps !== escalation.length)
      throw badField('escalation', 'Unknown post, or the same post twice');
    const place = { departmentId: input.departmentId, locationId };
    const jurisdiction = await db.jurisdiction.upsert({
      where: { departmentId_locationId: place },
      create: place,
      update: {},
    });
    return {
      ...facts,
      designationId: facts.designationId ?? null,
      titleHi: facts.titleHi ?? null,
      procedure: facts.procedure ?? null,
      procedureHi: facts.procedureHi ?? null,
      complaintUrl: facts.complaintUrl ?? null,
      jurisdictionId: jurisdiction.id,
    };
  }

  private async writeEscalation(
    db: Db,
    responsibilityId: string,
    { escalation }: ResponsibilityInput,
  ) {
    await db.escalationStep.deleteMany({ where: { responsibilityId } });
    await db.escalationStep.createMany({
      data: escalation.map((e, i) => ({
        responsibilityId,
        level: i + 1,
        ...e,
      })),
    });
  }
}

const post = (d: {
  entityId: string;
  entity: { displayName: string; status: EntityStatus };
}) => ({
  id: d.entityId,
  name: d.entity.displayName,
  status: d.entity.status,
});

function view(row: Row) {
  return compact({
    id: row.id,
    status: row.status,
    version: row.version,
    title: row.title,
    titleHi: row.titleHi,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    department: post(row.department),
    designation: row.designation ? post(row.designation) : undefined,
    locationId: row.jurisdiction.locationId,
    locationName: row.jurisdiction.location.name,
    procedure: row.procedure,
    procedureHi: row.procedureHi,
    complaintUrl: row.complaintUrl,
    escalation: row.escalationSteps.map((s) =>
      compact({
        designation: post(s.designation),
        afterDays: s.afterDays,
        note: s.note,
      }),
    ),
    sourceId: row.sourceId,
    sourceName: row.source.name,
    sourceReference: row.sourceReference,
    lastVerifiedAt: row.lastVerifiedAt?.toISOString(),
    nextReviewAt: row.nextReviewAt?.toISOString(),
  });
}
