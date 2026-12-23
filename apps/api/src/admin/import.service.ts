import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { channelHash } from '../common/channel.js';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { CONFIG, type AppEnv } from '../config.js';
import { compact } from '../discovery/entity-view.js';
import { Prisma } from '../generated/prisma/client.js';
import type { EntityType, ReviewStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import type { AdminContext } from './admin-context.js';
import { audit } from './audit.js';
import {
  addressOf,
  BUSINESS_CATEGORY,
  channelsOf,
  EMERGENCY_CATEGORY,
  importFile,
  type ImportPayload,
  placeDetails,
  rowErrors,
  suggestionsOf,
} from './import-file.js';
import { newSlug } from './listing-input.js';
import { ACTION } from './review.js';

type Db = Prisma.TransactionClient;
interface Finding {
  reviewNote?: ReviewNote;
  duplicateOfId?: string;
  entityId?: string;
  /** The directory already holds exactly this. */
  unchanged?: boolean;
}
type Import = Prisma.DataImportGetPayload<{ include: { source: true } }>;
type Row = Prisma.DataImportRowGetPayload<object>;

/** Why a row waits for a person instead of being applied with the rest. */
export type ReviewNote =
  | 'NOT_SUPPORTED'
  | 'CHANGED_BY_A_PERSON'
  | 'POSSIBLE_DUPLICATE'
  | 'NO_CATEGORY'
  | 'NO_DEPARTMENT'
  | 'PLACE_DOUBTFUL'
  | 'PARENT_MISSING';

const TIMEOUT = { timeout: 120_000, maxWait: 10_000 };
const CHUNK = 1000;

@Injectable()
export class ImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  /** Stores a file and marks the rows that need a person. Changes nothing in the directory. */
  async upload(
    admin: AdminContext,
    content: Buffer,
    locationId: string | undefined,
    fileName: string | undefined,
  ) {
    const file = parseFile(content);
    const { recordType } = file.import;
    const keys = file.rows.map((r) => r.payload.key);
    if (new Set(keys).size !== keys.length)
      throw invalidFile('rows', 'Two rows have the same key');
    if (new Set(file.rows.map((r) => r.rowNumber)).size !== file.rows.length)
      throw invalidFile('rows', 'Two rows have the same number');
    if (recordType !== 'LOCATION') {
      const place = locationId
        ? await this.prisma.location.findUnique({ where: { id: locationId } })
        : null;
      if (!place)
        throw invalidFile(
          'locationId',
          'Choose the district these records belong to',
        );
    }

    const { id } = await this.prisma.$transaction(async (db) => {
      const { key, reviewIntervalDays, ...facts } = file.source;
      // An existing source keeps its settings. Above all, a file can never grant permission to publish.
      const source = await db.dataSource.upsert({
        where: { key },
        create: { key, ...facts, reviewIntervalDays },
        update: {},
      });
      const created = await db.dataImport.create({
        data: {
          sourceId: source.id,
          importedById: admin.id,
          fileName: fileName ?? file.import.fileName,
          recordType,
          locationId: recordType === 'LOCATION' ? null : locationId,
          rowCount: file.rows.length,
        },
      });
      const rows = file.rows.map((r) => ({
        ...r,
        errors: rowErrors(r, recordType),
      }));
      const review: Map<string, Finding> =
        recordType === 'LOCATION'
          ? new Map<string, Finding>(
              rows
                .filter((r) =>
                  r.payload.flags.includes('PLACE_MAPPING_DOUBTFUL'),
                )
                .map((r) => [
                  r.payload.key,
                  { reviewNote: 'PLACE_DOUBTFUL' as const },
                ]),
            )
          : await this.reviewEntities(
              db,
              rows.filter((r) => !r.errors.length).map((r) => r.payload),
              locationId!,
            );
      for (let i = 0; i < rows.length; i += CHUNK) {
        await db.dataImportRow.createMany({
          data: rows.slice(i, i + CHUNK).map((r) => {
            const finding = r.errors.length
              ? undefined
              : review.get(r.payload.key);
            return {
              importId: created.id,
              rowNumber: r.rowNumber,
              payload: r.payload as Prisma.InputJsonObject,
              errors: r.errors.length ? r.errors : undefined,
              status: r.errors.length
                ? ('REJECTED' as const)
                : finding?.unchanged
                  ? ('APPROVED' as const)
                  : ('SUBMITTED' as const),
              ...(finding
                ? {
                    reviewNote: finding.reviewNote,
                    duplicateOfId: finding.duplicateOfId,
                    entityId: finding.entityId,
                  }
                : {}),
            };
          }),
        });
      }
      await audit(db, admin, 'import.uploaded', {
        objectType: 'data_import',
        objectId: created.id,
        metadata: { recordType, rows: rows.length },
      });
      return created;
    }, TIMEOUT);
    return this.get(id);
  }

  async list(cursor: string | undefined, limit: number) {
    const offset = this.cursors.decode(cursor, 'imports');
    const imports = await this.prisma.dataImport.findMany({
      include: { source: true, importedBy: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: offset,
      take: limit + 1,
    });
    const page = imports.slice(0, limit);
    const counts = await this.counts(page.map((i) => i.id));
    return compact({
      items: page.map((i) => importView(i, counts.get(i.id))),
      nextCursor:
        imports.length > limit
          ? this.cursors.encode(offset + limit, 'imports')
          : undefined,
    });
  }

  async get(id: string) {
    const row = await this.prisma.dataImport.findUnique({
      where: { id },
      include: { source: true, importedBy: true },
    });
    if (!row) throw notFound();
    return importView(row, (await this.counts([id])).get(id));
  }

  async rows(
    id: string,
    filter: { status?: ReviewStatus; needsReview?: boolean },
    cursor: string | undefined,
    limit: number,
  ) {
    await this.get(id);
    const query = { id, ...filter };
    const offset = this.cursors.decode(cursor, query);
    const rows = await this.prisma.dataImportRow.findMany({
      where: {
        importId: id,
        status: filter.status,
        ...(filter.needsReview
          ? {
              reviewNote: { not: null },
              status: { in: ['SUBMITTED', 'IN_REVIEW'] },
            }
          : {}),
      },
      orderBy: { rowNumber: 'asc' },
      skip: offset,
      take: limit + 1,
    });
    return compact({
      items: rows.slice(0, limit).map(rowView),
      nextCursor:
        rows.length > limit
          ? this.cursors.encode(offset + limit, query)
          : undefined,
    });
  }

  /** Applies every row nobody has to look at, or rejects what is left of the file. */
  async decide(
    admin: AdminContext,
    id: string,
    decision: 'APPLY' | 'REJECT',
    reason: string,
  ) {
    await this.prisma.$transaction(async (db) => {
      const file = await this.lock(db, id);
      if (decision === 'REJECT') {
        await db.dataImportRow.updateMany({
          where: { importId: id, status: { in: ['SUBMITTED', 'IN_REVIEW'] } },
          data: { status: 'REJECTED' },
        });
        await audit(db, admin, 'import.rejected', {
          objectType: 'data_import',
          objectId: id,
          reason,
        });
        await this.settle(db, id);
        return;
      }
      const rows = await db.dataImportRow.findMany({
        where: { importId: id, status: 'SUBMITTED', reviewNote: null },
        orderBy: { rowNumber: 'asc' },
      });
      const applied =
        file.recordType === 'LOCATION'
          ? await this.applyPlaces(db, admin, file, rows)
          : await this.applyEntities(db, admin, file, rows);
      await audit(db, admin, 'import.applied', {
        objectType: 'data_import',
        objectId: id,
        reason,
        metadata: { rows: applied },
      });
      await this.settle(db, id);
    }, TIMEOUT);
    return this.get(id);
  }

  /** The reviewer's answer for one row that was held back. */
  async decideRow(
    admin: AdminContext,
    id: string,
    rowId: string,
    input: {
      decision: 'APPLY' | 'REJECT';
      reason: string;
      categoryId?: string;
    },
  ) {
    return this.prisma.$transaction(async (db) => {
      const file = await this.lock(db, id);
      const row = await db.dataImportRow.findFirst({
        where: { id: rowId, importId: id },
      });
      if (!row) throw notFound();
      if (row.status !== 'SUBMITTED' && row.status !== 'IN_REVIEW')
        throw new Problem(
          409,
          'ALREADY_DECIDED',
          'This row is already decided',
        );
      if (input.decision === 'REJECT') {
        await db.dataImportRow.update({
          where: { id: rowId },
          data: { status: 'REJECTED' },
        });
      } else if (file.recordType === 'LOCATION') {
        if (!(await this.applyPlaces(db, admin, file, [row])))
          throw new Problem(
            409,
            'PARENT_MISSING',
            'Apply the place above this one first',
          );
      } else {
        await this.applyEntity(db, admin, file, row, input.categoryId);
      }
      await audit(
        db,
        admin,
        input.decision === 'APPLY'
          ? 'import.row_applied'
          : 'import.row_rejected',
        {
          objectType: 'data_import',
          objectId: id,
          reason: input.reason,
          metadata: { rowNumber: row.rowNumber },
        },
      );
      await this.settle(db, id);
      return rowView(
        await db.dataImportRow.findUniqueOrThrow({ where: { id: rowId } }),
      );
    }, TIMEOUT);
  }

  private async lock(db: Db, id: string): Promise<Import> {
    await db.$queryRaw`SELECT 1 FROM data_imports WHERE id = ${id}::uuid FOR UPDATE`;
    const file = await db.dataImport.findUnique({
      where: { id },
      include: { source: true },
    });
    if (!file) throw notFound();
    return file;
  }

  /** A file is done when no row waits. It is rejected only when nothing of it was used. */
  private async settle(db: Db, id: string) {
    const by = await db.dataImportRow.groupBy({
      by: ['status'],
      where: { importId: id },
      _count: true,
    });
    const has = (status: ReviewStatus) => by.some((b) => b.status === status);
    const status =
      has('SUBMITTED') || has('IN_REVIEW')
        ? 'IN_REVIEW'
        : has('APPROVED')
          ? 'APPROVED'
          : 'REJECTED';
    await db.dataImport.update({ where: { id }, data: { status } });
  }

  private async counts(ids: string[]) {
    const rows = await this.prisma.$queryRaw<
      {
        id: string;
        waiting: number;
        review: number;
        applied: number;
        rejected: number;
        invalid: number;
      }[]
    >`
      SELECT import_id AS id,
        (count(*) FILTER (WHERE status IN ('SUBMITTED', 'IN_REVIEW') AND review_note IS NULL))::int AS waiting,
        (count(*) FILTER (WHERE status IN ('SUBMITTED', 'IN_REVIEW') AND review_note IS NOT NULL))::int AS review,
        (count(*) FILTER (WHERE status = 'APPROVED'))::int AS applied,
        (count(*) FILTER (WHERE status = 'REJECTED' AND errors IS NULL))::int AS rejected,
        (count(*) FILTER (WHERE errors IS NOT NULL))::int AS invalid
      FROM data_import_rows WHERE import_id = ANY(${ids}::uuid[]) GROUP BY import_id`;
    return new Map(rows.map(({ id, ...count }) => [id, count]));
  }

  /** Compares every row with the directory in a few queries. */
  private async reviewEntities(
    db: Db,
    payloads: ImportPayload[],
    locationId: string,
  ) {
    const known = new Map(
      (
        await db.directoryEntity.findMany({
          where: { sourceKey: { in: payloads.map((p) => p.key) } },
          include: { contactChannels: { where: { visibility: 'PUBLIC' } } },
        })
      ).map((e) => [e.sourceKey, e]),
    );
    const touched = new Set(
      (
        await db.auditLog.findMany({
          where: {
            objectId: { in: [...known.values()].map((e) => e.id) },
            action: {
              in: [
                ACTION.updated,
                ACTION.checked,
                ACTION.published,
                ACTION.suspended,
                ACTION.removed,
                ACTION.returned,
              ],
            },
          },
          select: { objectId: true, metadata: true },
        })
      )
        .filter((h) => !(h.metadata as { importId?: string } | null)?.importId)
        .map((h) => h.objectId),
    );
    const hashes = payloads.flatMap((p) => this.hashes(p));
    const sameChannel = await db.contactChannel.findMany({
      where: { valueHash: { in: hashes }, visibility: 'PUBLIC' },
      include: {
        entity: {
          select: { id: true, type: true, sourceKey: true, status: true },
        },
      },
    });
    const sameName = new Map(
      (
        await db.directoryEntity.findMany({
          where: {
            locationId,
            displayName: {
              in: payloads.map((p) => p.name),
              mode: 'insensitive',
            },
            status: { not: 'REMOVED' },
          },
          select: { id: true, type: true, displayName: true, sourceKey: true },
        })
      ).map((e) => [`${e.type}:${e.displayName.toLowerCase()}`, e]),
    );

    const findings = new Map<string, Finding>();
    for (const p of payloads) {
      if (p.recordType === 'SERVICE') {
        findings.set(p.key, { reviewNote: 'NOT_SUPPORTED' });
        continue;
      }
      const own = this.hashes(p);
      const existing = known.get(p.key);
      if (existing) {
        const old = existing.contactChannels.map((c) => c.valueHash);
        const unchanged =
          existing.displayName === p.name &&
          old.length === own.length &&
          own.every((h) => old.includes(h));
        if (unchanged)
          findings.set(p.key, { unchanged, entityId: existing.id });
        else if (
          touched.has(existing.id) ||
          existing.status !== 'PENDING_REVIEW'
        ) {
          findings.set(p.key, {
            reviewNote: 'CHANGED_BY_A_PERSON',
            entityId: existing.id,
          });
        }
        continue;
      }
      const twin =
        sameChannel.find(
          (c) =>
            c.valueHash !== null &&
            own.includes(c.valueHash) &&
            c.entity.type === p.recordType &&
            c.entity.status !== 'REMOVED' &&
            c.entity.sourceKey !== p.key,
        )?.entity ?? sameName.get(`${p.recordType}:${p.name.toLowerCase()}`);
      const guess = suggestionsOf(p);
      if (twin)
        findings.set(p.key, {
          reviewNote: 'POSSIBLE_DUPLICATE',
          duplicateOfId: twin.id,
        });
      else if (
        p.recordType === 'HELPLINE' &&
        !EMERGENCY_CATEGORY[guess.category ?? '']
      )
        findings.set(p.key, { reviewNote: 'NO_CATEGORY' });
      else if (p.recordType === 'DESIGNATION' && !guess.department)
        findings.set(p.key, { reviewNote: 'NO_DEPARTMENT' });
    }
    return findings;
  }

  private hashes(p: ImportPayload): string[] {
    return channelsOf(p).flatMap((c) =>
      c.success
        ? [channelHash(c.data.value, this.config.CHANNEL_HASH_KEY)]
        : [],
    );
  }

  /**
   * Places are public as soon as they exist, so they need the source's
   * permission and a second person now. Rows without a known parent stay behind.
   */
  private async applyPlaces(
    db: Db,
    admin: AdminContext,
    file: Import,
    rows: Row[],
  ): Promise<number> {
    if (!file.source.publishAllowed)
      throw new Problem(
        409,
        'SOURCE_NOT_PERMITTED',
        'The source has not given permission to publish',
      );
    if (file.importedById === admin.id)
      throw new Problem(
        409,
        'SECOND_PERSON_REQUIRED',
        'Someone else must apply the places you uploaded',
      );
    const places = rows.map((row) => {
      const p = row.payload as unknown as ImportPayload;
      return {
        row,
        name: p.name,
        key: p.key,
        ...placeDetails.parse(p.details),
      };
    });
    const known = await db.location.findMany({
      where: {
        OR: [
          {
            sourceKey: {
              in: [
                ...new Set(
                  places.flatMap((p) => [
                    p.key,
                    ...(p.parent ? [p.parent.key] : []),
                  ]),
                ),
              ],
            },
          },
          { lgdCode: { in: places.flatMap((p) => p.lgdCode ?? []) } },
        ],
      },
    });
    const byKey = new Map(known.map((l) => [l.sourceKey, l]));
    const byCode = new Map(known.map((l) => [`${l.type}:${l.lgdCode}`, l]));
    const paths = new Map(
      known.flatMap((l) =>
        l.sourceKey ? [[l.sourceKey, { id: l.id, path: l.path }] as const] : [],
      ),
    );

    const added: Prisma.LocationCreateManyInput[] = [];
    const applied: string[] = [];
    const orphans: string[] = [];
    // The file lists parents before children.
    for (const p of places) {
      const existing =
        byKey.get(p.key) ??
        (p.lgdCode ? byCode.get(`${p.type}:${p.lgdCode}`) : undefined);
      if (existing) {
        paths.set(p.key, existing);
        const locked =
          existing.type === 'STATE' || existing.type === 'DISTRICT';
        if (
          !locked &&
          (existing.name !== p.name || existing.sourceKey !== p.key)
        ) {
          await db.location.update({
            where: { id: existing.id },
            data: { name: p.name, sourceKey: p.key },
          });
        }
        applied.push(p.row.id);
        continue;
      }
      const parent = p.parent && paths.get(p.parent.key);
      if (!parent) {
        orphans.push(p.row.id);
        continue;
      }
      const id = randomUUID();
      const path = `${parent.path}${id}/`;
      paths.set(p.key, { id, path });
      added.push({
        id,
        path,
        parentId: parent.id,
        type: p.type,
        name: p.name,
        lgdCode: p.lgdCode,
        sourceKey: p.key,
      });
      applied.push(p.row.id);
    }
    for (let i = 0; i < added.length; i += CHUNK)
      await db.location.createMany({ data: added.slice(i, i + CHUNK) });
    await db.dataImportRow.updateMany({
      where: { id: { in: applied } },
      data: { status: 'APPROVED' },
    });
    await db.dataImportRow.updateMany({
      where: { id: { in: orphans } },
      data: { reviewNote: 'PARENT_MISSING' },
    });
    return applied.length;
  }

  private async applyEntities(
    db: Db,
    admin: AdminContext,
    file: Import,
    rows: Row[],
  ): Promise<number> {
    for (const row of rows) await this.applyEntity(db, admin, file, row);
    return rows.length;
  }

  /** Creates or updates one listing. It always lands in the review queue, never in public. */
  private async applyEntity(
    db: Db,
    admin: AdminContext,
    file: Import,
    row: Row,
    chosenCategoryId?: string,
  ) {
    const p = row.payload as unknown as ImportPayload;
    if (p.recordType === 'SERVICE' || p.recordType === 'LOCATION')
      throw new Problem(
        409,
        'NOT_SUPPORTED',
        'The directory has no place for this kind of record yet',
      );
    const type: EntityType = p.recordType;
    const guess = suggestionsOf(p);
    const kind = type === 'HELPLINE' ? 'EMERGENCY' : 'BUSINESS';
    // A file may name one of our own business categories; an unknown one is simply not found.
    const slug =
      type === 'HELPLINE'
        ? EMERGENCY_CATEGORY[guess.category ?? '']
        : (BUSINESS_CATEGORY[guess.category ?? ''] ?? guess.category);
    const category = chosenCategoryId
      ? await db.category.findFirst({ where: { id: chosenCategoryId, kind } })
      : slug
        ? await db.category.findUnique({ where: { kind_slug: { kind, slug } } })
        : null;
    if ((chosenCategoryId || type === 'HELPLINE') && !category) {
      throw new Problem(400, 'VALIDATION_FAILED', 'Choose a category', [
        { path: 'categoryId', message: 'Choose a category for this record' },
      ]);
    }
    if (type === 'DESIGNATION' && !guess.department) {
      throw new Problem(
        409,
        'NO_DEPARTMENT',
        'Create this post by hand, so you can choose its department',
      );
    }

    const existing = await db.directoryEntity.findUnique({
      where: { sourceKey: p.key },
    });
    if (existing && existing.type !== type)
      throw new Problem(
        409,
        'TYPE_CHANGED',
        'A record of another type already uses this key',
      );
    const data = {
      displayName: p.name,
      status: 'PENDING_REVIEW' as const,
      sourceId: file.sourceId,
      sourceReference: p.provenance.sourceUrl,
      sourceCollectedAt: new Date(p.provenance.collectedAt),
    };
    const metadata = { importId: file.id, importedById: file.importedById };
    const { id: entityId } = existing
      ? await db.directoryEntity.update({
          where: { id: existing.id },
          data: { ...data, version: { increment: 1 } },
        })
      : await db.directoryEntity.create({
          data: {
            type,
            slug: newSlug(p.name),
            sourceKey: p.key,
            locationId: file.locationId,
            ...data,
          },
        });

    await db.contactChannel.deleteMany({
      where: { entityId, visibility: 'PUBLIC' },
    });
    await db.contactChannel.createMany({
      data: channelsOf(p).flatMap((c) =>
        c.success
          ? [
              {
                entityId,
                entityType: type,
                kind: c.data.kind,
                label: c.data.label,
                visibility: 'PUBLIC' as const,
                publicValue: c.data.value,
                valueHash: channelHash(
                  c.data.value,
                  this.config.CHANNEL_HASH_KEY,
                ),
              },
            ]
          : [],
      ),
    });

    if (type === 'HELPLINE') {
      const serviceClass = guess.serviceClass ?? 'OFFICIAL';
      await db.emergencyListing.upsert({
        where: { entityId },
        create: { entityId, categoryId: category!.id, serviceClass },
        update: {
          approvedAt: null,
          approvedById: null,
          offlineEligible: false,
          ...(chosenCategoryId ? { categoryId: chosenCategoryId } : {}),
        },
      });
    } else if (type === 'ORGANIZATION') {
      await db.organization.upsert({
        where: { entityId },
        create: { entityId, kind: guess.organizationKind ?? 'INSTITUTION' },
        update: {},
      });
      if (
        category &&
        !(await db.entityCategory.count({ where: { entityId } }))
      ) {
        await db.entityCategory.create({
          data: { entityId, categoryId: category.id, isPrimary: true },
        });
      }
      const addressLine = addressOf(p);
      const branch = await db.organizationBranch.findFirst({
        where: { organizationId: entityId, isPrimary: true },
      });
      if (branch)
        await db.organizationBranch.update({
          where: { id: branch.id },
          data: { addressLine },
        });
      else if (addressLine && file.locationId) {
        await db.organizationBranch.create({
          data: {
            organizationId: entityId,
            locationId: file.locationId,
            name: p.name,
            addressLine,
            isPrimary: true,
          },
        });
      }
    } else {
      const departmentId = await this.department(
        db,
        admin,
        file,
        guess.department!,
        metadata,
      );
      await db.designation.upsert({
        where: { entityId },
        create: { entityId, departmentId, title: p.name },
        update: { title: p.name },
      });
    }

    await audit(db, admin, existing ? ACTION.updated : ACTION.created, {
      objectType: 'directory_entity',
      objectId: entityId,
      metadata,
    });
    await enqueueEntityChanged(db, entityId);
    await db.dataImportRow.update({
      where: { id: row.id },
      data: { status: 'APPROVED', entityId },
    });
  }

  /** The department the scraper suggested, created for review when it is not there yet. */
  private async department(
    db: Db,
    admin: AdminContext,
    file: Import,
    name: string,
    metadata: Prisma.InputJsonObject,
  ): Promise<string> {
    const sourceKey = `${file.source.key}:department:${file.locationId}:${name.toLowerCase()}`;
    const existing = await db.directoryEntity.findFirst({
      where: {
        type: 'DEPARTMENT',
        status: { not: 'REMOVED' },
        OR: [
          { sourceKey },
          {
            locationId: file.locationId,
            displayName: { equals: name, mode: 'insensitive' },
          },
        ],
      },
    });
    if (existing) return existing.id;
    const { id } = await db.directoryEntity.create({
      data: {
        type: 'DEPARTMENT',
        status: 'PENDING_REVIEW',
        slug: newSlug(name),
        displayName: name,
        sourceKey,
        locationId: file.locationId,
        sourceId: file.sourceId,
        sourceReference: file.source.url,
        department: { create: {} },
      },
    });
    await audit(db, admin, ACTION.created, {
      objectType: 'directory_entity',
      objectId: id,
      metadata,
    });
    return id;
  }
}

function parseFile(content: Buffer) {
  let json: unknown;
  try {
    json = JSON.parse(content.toString('utf8'));
  } catch {
    throw invalidFile('file', 'This is not a JSON file');
  }
  const result = importFile.safeParse(json);
  if (result.success) return result.data;
  throw new Problem(
    400,
    'VALIDATION_FAILED',
    'This is not an import file',
    result.error.issues
      .slice(0, 20)
      .map((i) => ({ path: i.path.join('.'), message: i.message })),
  );
}

const invalidFile = (path: string, message: string) =>
  new Problem(400, 'VALIDATION_FAILED', message, [{ path, message }]);

const NO_COUNTS = {
  waiting: 0,
  review: 0,
  applied: 0,
  rejected: 0,
  invalid: 0,
};

const importView = (
  i: Prisma.DataImportGetPayload<{
    include: { source: true; importedBy: true };
  }>,
  counts = NO_COUNTS,
) =>
  compact({
    id: i.id,
    status: i.status,
    recordType: i.recordType,
    fileName: i.fileName,
    sourceId: i.sourceId,
    sourceName: i.source.name,
    publishAllowed: i.source.publishAllowed,
    importedById: i.importedById,
    importedByName: i.importedBy.fullName,
    createdAt: i.createdAt.toISOString(),
    rowCount: i.rowCount,
    ...counts,
  });

const rowView = (r: Row) =>
  compact({
    id: r.id,
    rowNumber: r.rowNumber,
    payload: r.payload as Prisma.JsonObject,
    errors: r.errors as string[] | null,
    reviewNote: r.reviewNote,
    duplicateOfId: r.duplicateOfId,
    entityId: r.entityId,
    status: r.status,
  });
