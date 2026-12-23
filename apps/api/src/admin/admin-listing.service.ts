import { Inject, Injectable } from '@nestjs/common';
import { EDITORS } from '../business/access.js';
import { channelHash } from '../common/channel.js';
import { CursorService } from '../common/cursor.js';
import { badField, notFound, Problem } from '../common/problem.js';
import { CONFIG, type AppEnv } from '../config.js';
import { notifyBusiness } from '../contact/notification.service.js';
import { compact } from '../discovery/entity-view.js';
import { Prisma } from '../generated/prisma/client.js';
import type { EntityStatus, EntityType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import type { AdminContext } from './admin-context.js';
import { forbidden } from './admin.guard.js';
import { audit } from './audit.js';
import {
  type BusinessInput,
  type ListingInput,
  newSlug,
} from './listing-input.js';
import {
  ACTION,
  BLOCK_TITLES,
  type Decision,
  DECISIONS,
  historyOf,
  isOfficial,
  losesOfficialSource,
  nextReview,
  publishBlocks,
} from './review.js';
import type { Permission } from './roles.js';

type Db = Prisma.TransactionClient;

export { badField };

const include = {
  source: true,
  location: true,
  entityCategories: true,
  contactChannels: {
    where: { visibility: 'PUBLIC' },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  },
  organization: true,
  department: true,
  designation: {
    include: {
      roleAssignments: { where: { endsOn: null }, include: { source: true } },
    },
  },
  emergencyListing: true,
} satisfies Prisma.DirectoryEntityInclude;

type Row = Prisma.DirectoryEntityGetPayload<{ include: typeof include }>;

export interface ListingFilter {
  type?: EntityType;
  status?: EntityStatus;
  locationId?: string;
  dueForReview?: boolean;
  q?: string;
  cursor?: string;
  limit: number;
}

const conflict = () =>
  new Problem(
    409,
    'VERSION_CONFLICT',
    'Someone changed this listing. Load it again.',
  );

/**
 * Listings as administrators see them. Personal profiles are left out: they
 * need the case-based review that arrives with accounts.
 */
@Injectable()
export class AdminListingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  async list(admin: AdminContext, { cursor, limit, ...filter }: ListingFilter) {
    const offset = this.cursors.decode(cursor, filter);
    const place = filter.locationId
      ? await this.prisma.location.findUnique({
          where: { id: filter.locationId },
        })
      : undefined;
    if (place === null) throw notFound();
    const rows = await this.prisma.directoryEntity.findMany({
      where: {
        AND: [
          admin.entityScope('listing.view'),
          { type: filter.type ?? { not: 'PROFILE' } },
          { type: { not: 'PROFILE' }, status: filter.status },
          place ? { location: { path: { startsWith: place.path } } } : {},
          filter.dueForReview
            ? { status: 'PUBLISHED', nextReviewAt: { lte: new Date() } }
            : {},
          filter.q
            ? {
                OR: [
                  {
                    displayName: {
                      contains: escapeLike(filter.q),
                      mode: 'insensitive',
                    },
                  },
                  { displayNameHi: { contains: escapeLike(filter.q) } },
                  // An administrator often starts from the number someone complained about.
                  {
                    contactChannels: {
                      some: {
                        visibility: 'PUBLIC',
                        valueHash: channelHash(
                          filter.q,
                          this.config.CHANNEL_HASH_KEY,
                        ),
                      },
                    },
                  },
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
      items: rows.slice(0, limit).map((r) => view(r)),
      nextCursor:
        rows.length > limit
          ? this.cursors.encode(offset + limit, filter)
          : undefined,
    });
  }

  async get(admin: AdminContext, id: string) {
    const row = await this.load(this.prisma, admin, 'listing.view', id);
    const [blocks, history, business, importRow] = await Promise.all([
      this.blocks(this.prisma, row, admin.id),
      historyOf(this.prisma, id),
      row.type === 'ORGANIZATION' ? this.business(id) : undefined,
      this.prisma.dataImportRow.findFirst({
        where: { entityId: id },
        orderBy: { import: { createdAt: 'desc' } },
      }),
    ]);
    return {
      ...view(row),
      publishBlocks: blocks,
      history,
      ...(business ? { business } : {}),
      ...(importRow
        ? { importPayload: importRow.payload as Prisma.JsonObject }
        : {}),
    };
  }

  async create(admin: AdminContext, input: ListingInput) {
    const id = await this.prisma.$transaction(async (db) => {
      await this.checkReferences(db, input);
      const { id } = await db.directoryEntity.create({
        data: {
          type: input.type,
          status: 'PENDING_REVIEW',
          slug: newSlug(input.displayName),
          ...entityData(input),
        },
      });
      await this.writeParts(db, id, input);
      // Reads back through the scope, so nobody can create outside their own area.
      await this.load(db, admin, 'listing.edit', id);
      await audit(db, admin, ACTION.created, {
        objectType: 'directory_entity',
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
    input: ListingInput,
  ) {
    await this.change(
      admin,
      'listing.edit',
      id,
      version,
      async (db, before) => {
        if (before.type !== input.type)
          throw new Problem(
            400,
            'VALIDATION_FAILED',
            'The type of a listing cannot change',
          );
        await this.checkReferences(db, input);
        const source = await this.source(db, input.sourceId);
        if (losesOfficialSource(before.source, source))
          throw badField('sourceId', 'Keep an official source on this record');
        // An official record leaves the public directory until a second person agrees.
        const official =
          isOfficial(before) || isOfficial({ ...before, source });
        await db.directoryEntity.update({
          where: { id },
          data: {
            ...entityData(input),
            ...(official || before.status !== 'PUBLISHED'
              ? { status: 'PENDING_REVIEW' }
              : {}),
          },
        });
        await this.withdrawApproval(db, before);
        await this.writeParts(db, id, input);
        await this.load(db, admin, 'listing.edit', id);
        await audit(db, admin, ACTION.updated, {
          objectType: 'directory_entity',
          objectId: id,
          metadata: { before: snapshot(before) },
        });
      },
    );
    return this.get(admin, id);
  }

  /** Branches, services and weekly hours. Holidays and hours of one branch stay. */
  async setBusiness(
    admin: AdminContext,
    id: string,
    version: number,
    input: BusinessInput,
  ) {
    await this.change(
      admin,
      'listing.edit',
      id,
      version,
      async (db, before) => {
        if (before.type !== 'ORGANIZATION')
          throw new Problem(
            400,
            'VALIDATION_FAILED',
            'Only a business or institution has these details',
          );
        const placeIds = [...new Set(input.branches.map((b) => b.locationId))];
        if (
          (await db.location.count({ where: { id: { in: placeIds } } })) !==
          placeIds.length
        )
          throw badField('branches', 'Unknown place');

        const kept = (rows: { id?: string }[]) =>
          rows.flatMap((r) => r.id ?? []);
        const branchIds = kept(input.branches);
        const serviceIds = kept(input.services);
        if (
          (await db.organizationBranch.count({
            where: { id: { in: branchIds }, organizationId: id },
          })) !== new Set(branchIds).size
        )
          throw badField('branches', 'Unknown branch');
        if (
          (await db.service.count({
            where: { id: { in: serviceIds }, entityId: id },
          })) !== new Set(serviceIds).size
        )
          throw badField('services', 'Unknown service');

        await db.organizationBranch.deleteMany({
          where: { organizationId: id, id: { notIn: branchIds } },
        });
        for (const [i, { id: branchId, ...b }] of input.branches.entries()) {
          const data = {
            ...b,
            addressLine: b.addressLine ?? null,
            isPrimary: i === 0,
          };
          if (branchId)
            await db.organizationBranch.update({
              where: { id: branchId },
              data,
            });
          else
            await db.organizationBranch.create({
              data: { organizationId: id, ...data },
            });
        }
        await db.service.deleteMany({
          where: { entityId: id, id: { notIn: serviceIds } },
        });
        for (const { id: serviceId, ...s } of input.services) {
          const data = {
            ...s,
            nameHi: s.nameHi ?? null,
            priceMinPaise: s.priceMinPaise ?? null,
            priceMaxPaise: s.priceMaxPaise ?? null,
          };
          if (serviceId)
            await db.service.update({ where: { id: serviceId }, data });
          else await db.service.create({ data: { entityId: id, ...data } });
        }
        await db.availability.deleteMany({
          where: { entityId: id, branchId: null, dayOfWeek: { not: null } },
        });
        await db.availability.createMany({
          data: input.hours.map((h) => ({ entityId: id, ...h })),
        });
        // An official record or emergency contact needs its second person again.
        if (isOfficial(before) || before.status !== 'PUBLISHED') {
          await this.withdrawApproval(db, before);
          await db.directoryEntity.update({
            where: { id },
            data: { status: 'PENDING_REVIEW' },
          });
        }
        await audit(db, admin, ACTION.updated, {
          objectType: 'directory_entity',
          objectId: id,
          reason: 'Changed branches, services or hours',
        });
      },
    );
    return this.get(admin, id);
  }

  private async business(id: string) {
    const [branches, services, hours] = await Promise.all([
      this.prisma.organizationBranch.findMany({
        where: { organizationId: id },
        include: { location: true },
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.service.findMany({
        where: { entityId: id },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.availability.findMany({
        where: {
          entityId: id,
          branchId: null,
          dayOfWeek: { not: null },
          isClosed: false,
        },
        orderBy: [{ dayOfWeek: 'asc' }, { opensMinute: 'asc' }],
      }),
    ]);
    return {
      branches: branches.map((b) =>
        compact({
          id: b.id,
          name: b.name,
          locationId: b.locationId,
          locationName: b.location.name,
          addressLine: b.addressLine,
        }),
      ),
      services: services.map((s) =>
        compact({
          id: s.id,
          name: s.name,
          nameHi: s.nameHi,
          priceMinPaise: s.priceMinPaise,
          priceMaxPaise: s.priceMaxPaise,
          isActive: s.isActive,
        }),
      ),
      hours: hours.map((h) => ({
        dayOfWeek: h.dayOfWeek!,
        opensMinute: h.opensMinute!,
        closesMinute: h.closesMinute!,
      })),
    };
  }

  async setEmergencyDetails(
    admin: AdminContext,
    version: number,
    input: {
      entityId: string;
      categoryId: string;
      serviceClass: 'OFFICIAL' | 'COMMERCIAL';
      isNational: boolean;
      is24x7: boolean;
      sortOrder: number;
    },
  ) {
    const { entityId, ...details } = input;
    await this.change(
      admin,
      'emergency.edit',
      entityId,
      version,
      async (db, before) => {
        if (before.type !== 'HELPLINE' && before.type !== 'ORGANIZATION') {
          throw new Problem(
            400,
            'VALIDATION_FAILED',
            'Only a helpline or an organization can be an emergency contact',
          );
        }
        const category = await db.category.findUnique({
          where: { id: details.categoryId },
        });
        if (category?.kind !== 'EMERGENCY')
          throw badField('categoryId', 'Choose an emergency category');
        await this.withdrawApproval(db, before);
        await db.emergencyListing.upsert({
          where: { entityId },
          create: { entityId, ...details },
          update: details,
        });
        await db.directoryEntity.update({
          where: { id: entityId },
          data: { status: 'PENDING_REVIEW' },
        });
        await audit(db, admin, ACTION.updated, {
          objectType: 'directory_entity',
          objectId: entityId,
          metadata: { before: snapshot(before) },
        });
      },
    );
    return this.get(admin, entityId);
  }

  /** Records that this person called the number or opened the source today. */
  async check(admin: AdminContext, id: string, version: number, note: string) {
    const permission = admin.can('listing.edit')
      ? 'listing.edit'
      : 'listing.publish';
    await this.change(admin, permission, id, version, async (db, before) => {
      const now = new Date();
      if (before.status === 'PUBLISHED') {
        await db.directoryEntity.update({
          where: { id },
          data: { lastVerifiedAt: now, nextReviewAt: nextReview(before, now) },
        });
      }
      await db.contactChannel.updateMany({
        where: { entityId: id, visibility: 'PUBLIC' },
        data: { lastConfirmedAt: now },
      });
      await audit(db, admin, ACTION.checked, {
        objectType: 'directory_entity',
        objectId: id,
        reason: note,
      });
    });
    return this.get(admin, id);
  }

  /**
   * Publishing an emergency contact needs `emergency.approve`; other listings
   * need `listing.publish`. Both go through the same second-person rule.
   */
  async decide(
    admin: AdminContext,
    id: string,
    version: number,
    decision: Decision,
    reason: string,
    permission: Extract<Permission, 'listing.publish' | 'emergency.approve'>,
  ) {
    await this.change(admin, permission, id, version, async (db, before) => {
      const isEmergency =
        before.type === 'HELPLINE' || before.emergencyListing !== null;
      if (permission === 'emergency.approve' && !isEmergency) throw notFound();
      if (decision !== 'PUBLISH') {
        const [status, action] = DECISIONS[decision];
        await this.withdrawApproval(db, before);
        await db.directoryEntity.update({ where: { id }, data: { status } });
        await audit(db, admin, action, {
          objectType: 'directory_entity',
          objectId: id,
          reason,
        });
        return;
      }
      if (isEmergency && permission !== 'emergency.approve') {
        throw new Problem(
          409,
          'EMERGENCY_APPROVAL_REQUIRED',
          'An emergency contact needs an emergency approval',
        );
      }
      const [block] = await this.blocks(db, before, admin.id);
      if (block) throw new Problem(409, block, BLOCK_TITLES[block]);
      const now = new Date();
      await db.directoryEntity.update({
        where: { id },
        data: {
          status: 'PUBLISHED',
          isDiscoverable: true,
          publishedAt: before.publishedAt ?? now,
          lastVerifiedAt: now,
          nextReviewAt: nextReview(before, now),
        },
      });
      if (before.emergencyListing) {
        await db.emergencyListing.update({
          where: { entityId: id },
          data: {
            approvedAt: now,
            approvedById: admin.id,
            offlineEligible:
              before.emergencyListing.serviceClass === 'OFFICIAL',
          },
        });
      }
      await audit(db, admin, ACTION.published, {
        objectType: 'directory_entity',
        objectId: id,
        reason,
      });
    });
    return this.get(admin, id);
  }

  /**
   * Records who holds a post, or that nobody does. The post leaves the public
   * directory until a second person agrees, because a wrong name does harm.
   */
  async assignOfficer(
    admin: AdminContext,
    id: string,
    version: number,
    input: {
      officerName?: string;
      startsOn: string;
      sourceId: string;
      sourceReference?: string;
    },
  ) {
    await this.change(
      admin,
      'listing.edit',
      id,
      version,
      async (db, before) => {
        if (!before.designation) throw notFound();
        if (!(await this.source(db, input.sourceId)))
          throw badField('sourceId', 'Unknown source');
        const startsOn = new Date(input.startsOn);
        const [current] = before.designation.roleAssignments;
        if (current && startsOn < current.startsOn)
          throw badField('startsOn', 'The current officer started later');
        await db.roleAssignment.updateMany({
          where: { designationId: id, endsOn: null },
          data: { endsOn: startsOn },
        });
        if (input.officerName) {
          await db.roleAssignment.create({
            data: {
              designationId: id,
              officerName: input.officerName,
              startsOn,
              sourceId: input.sourceId,
              sourceReference: input.sourceReference,
            },
          });
        }
        await db.directoryEntity.update({
          where: { id },
          data: { status: 'PENDING_REVIEW' },
        });
        await audit(db, admin, ACTION.updated, {
          objectType: 'directory_entity',
          objectId: id,
          reason: input.officerName
            ? 'Entered the current officer'
            : 'Marked the post as vacant',
          metadata: { before: snapshot(before) },
        });
      },
    );
    return this.get(admin, id);
  }

  /** The shared rules, and the officer's name needs a permitted source of its own. */
  private async blocks(db: Db, row: Row, adminId: string) {
    const blocks = await publishBlocks(db, row, adminId);
    const officerBlocked = row.designation?.roleAssignments.some(
      (a) => !a.source.publishAllowed,
    );
    return officerBlocked && !blocks.includes('SOURCE_NOT_PERMITTED')
      ? (['SOURCE_NOT_PERMITTED', ...blocks] as const)
      : blocks;
  }

  /**
   * Runs one change on a locked row. The version check means nobody changes or
   * approves something other than what was on their screen.
   */
  private async change(
    admin: AdminContext,
    permission: Permission,
    id: string,
    version: number,
    apply: (db: Db, before: Row) => Promise<void>,
  ) {
    await this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM directory_entities WHERE id = ${id}::uuid FOR UPDATE`;
      const before = await this.load(db, admin, permission, id);
      if (before.version !== version) throw conflict();
      await apply(db, before);
      const { status } = await db.directoryEntity.update({
        where: { id },
        data: { version: { increment: 1 } },
      });
      if (status !== before.status)
        await notifyBusiness(
          db,
          id,
          EDITORS,
          'business_reviewed',
          `/account/businesses/${id}`,
        );
      await enqueueEntityChanged(db, id);
    });
  }

  private async load(
    db: Db,
    admin: AdminContext,
    permission: Permission,
    id: string,
  ): Promise<Row> {
    const row = await db.directoryEntity.findFirst({
      where: { id, type: { not: 'PROFILE' } },
      include,
    });
    if (!row) throw notFound();
    const inScope = await db.directoryEntity.count({
      where: { AND: [{ id }, admin.entityScope(permission)] },
    });
    if (!inScope) throw forbidden();
    return row;
  }

  private async withdrawApproval(db: Db, before: Row) {
    if (!before.emergencyListing) return;
    await db.emergencyListing.update({
      where: { entityId: before.id },
      data: { approvedAt: null, approvedById: null, offlineEligible: false },
    });
  }

  private source(db: Db, sourceId: string | undefined) {
    return sourceId
      ? db.dataSource.findUnique({ where: { id: sourceId } })
      : null;
  }

  private async checkReferences(db: Db, input: ListingInput) {
    if (input.sourceId && !(await this.source(db, input.sourceId)))
      throw badField('sourceId', 'Unknown source');
    if (
      input.locationId &&
      !(await db.location.findUnique({ where: { id: input.locationId } }))
    ) {
      throw badField('locationId', 'Unknown place');
    }
    const found = await db.category.count({
      where: { id: { in: input.categoryIds } },
    });
    if (found !== new Set(input.categoryIds).size)
      throw badField('categoryIds', 'Unknown category');
    if (
      input.type === 'DESIGNATION' &&
      !(await db.department.findUnique({
        where: { entityId: input.details.departmentId },
      }))
    ) {
      throw badField('details.departmentId', 'Unknown department');
    }
  }

  private async writeParts(db: Db, entityId: string, input: ListingInput) {
    await db.entityCategory.deleteMany({ where: { entityId } });
    await db.entityCategory.createMany({
      data: [...new Set(input.categoryIds)].map((categoryId, i) => ({
        entityId,
        categoryId,
        isPrimary: i === 0,
      })),
    });
    await db.contactChannel.deleteMany({
      where: { entityId, visibility: 'PUBLIC' },
    });
    await db.contactChannel.createMany({
      data: input.publicChannels.map((c) => ({
        entityId,
        entityType: input.type,
        kind: c.kind,
        label: c.label,
        visibility: 'PUBLIC',
        publicValue: c.value,
        valueHash: channelHash(c.value, this.config.CHANNEL_HASH_KEY),
      })),
    });
    switch (input.type) {
      case 'ORGANIZATION': {
        const data = {
          ...input.details,
          website: input.details.website ?? null,
        };
        await db.organization.upsert({
          where: { entityId },
          create: { entityId, ...data },
          update: data,
        });
        break;
      }
      case 'DEPARTMENT': {
        const data = {
          abbreviation: input.details.abbreviation ?? null,
          officeAddress: input.details.officeAddress ?? null,
          complaintProcedure: input.details.complaintProcedure ?? null,
          complaintProcedureHi: input.details.complaintProcedureHi ?? null,
        };
        await db.department.upsert({
          where: { entityId },
          create: { entityId, ...data },
          update: data,
        });
        break;
      }
      case 'DESIGNATION': {
        const data = {
          departmentId: input.details.departmentId,
          title: input.displayName,
          titleHi: input.displayNameHi ?? null,
        };
        await db.designation.upsert({
          where: { entityId },
          create: { entityId, ...data },
          update: data,
        });
        break;
      }
    }
  }
}

export const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

const entityData = (input: ListingInput) => ({
  displayName: input.displayName,
  displayNameHi: input.displayNameHi ?? null,
  summary: input.summary ?? null,
  summaryHi: input.summaryHi ?? null,
  locationId: input.locationId ?? null,
  sourceId: input.sourceId ?? null,
  sourceReference: input.sourceReference ?? null,
});

/** What the audit log keeps of the old version. Public facts only. */
const snapshot = (row: Row) =>
  compact({
    status: row.status,
    displayName: row.displayName,
    displayNameHi: row.displayNameHi,
    channels: row.contactChannels.map((c) => ({
      kind: c.kind,
      value: c.publicValue,
    })),
    sourceReference: row.sourceReference,
  });

function view(row: Row) {
  return compact({
    id: row.id,
    type: row.type,
    status: row.status,
    displayName: row.displayName,
    displayNameHi: row.displayNameHi,
    summary: row.summary,
    summaryHi: row.summaryHi,
    locationId: row.locationId,
    locationName: row.location?.name,
    categoryIds: row.entityCategories
      .toSorted((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
      .map((c) => c.categoryId),
    sourceId: row.sourceId,
    sourceName: row.source?.name,
    sourceReference: row.sourceReference,
    lastVerifiedAt: row.lastVerifiedAt?.toISOString(),
    nextReviewAt: row.nextReviewAt?.toISOString(),
    version: row.version,
    publicChannels: row.contactChannels.map((c) =>
      compact({
        id: c.id,
        kind: c.kind,
        label: c.label,
        value: c.publicValue ?? '',
      }),
    ),
    details: details(row),
    emergency: row.emergencyListing
      ? {
          categoryId: row.emergencyListing.categoryId,
          serviceClass: row.emergencyListing.serviceClass,
          isNational: row.emergencyListing.isNational,
          is24x7: row.emergencyListing.is24x7,
          sortOrder: row.emergencyListing.sortOrder,
          isApproved: row.emergencyListing.approvedAt !== null,
        }
      : undefined,
  });
}

function details(row: Row): Record<string, unknown> {
  if (row.organization) {
    const { kind, website, isAppointmentOnly } = row.organization;
    return compact({ kind, website, isAppointmentOnly });
  }
  if (row.department) {
    const {
      abbreviation,
      officeAddress,
      complaintProcedure,
      complaintProcedureHi,
    } = row.department;
    return compact({
      abbreviation,
      officeAddress,
      complaintProcedure,
      complaintProcedureHi,
    });
  }
  if (!row.designation) return {};
  const [officer] = row.designation.roleAssignments;
  return compact({
    departmentId: row.designation.departmentId,
    officerName: officer?.officerName,
    officerSince: officer?.startsOn.toISOString().slice(0, 10),
    officerSourceName: officer?.source.name,
  });
}
