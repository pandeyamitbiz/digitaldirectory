import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { notFound, Problem } from '../common/problem.js';
import { compact } from '../discovery/entity-view.js';
import type { DataSource } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import type { AdminContext } from './admin-context.js';
import { audit } from './audit.js';
import { webAddress } from './listing-input.js';
import { ACTION } from './review.js';

export const sourceInput = z.strictObject({
  name: z.string().trim().min(2).max(200),
  kind: z
    .string()
    .trim()
    .regex(
      /^[A-Z][A-Z_]{1,40}$/,
      'Use capital letters and _, such as OFFICIAL_WEBSITE',
    ),
  url: webAddress.optional(),
  permittedUse: z.string().trim().min(3).max(1000),
  reviewIntervalDays: z.number().int().min(1).max(730).default(180),
});

export const permissionInput = z.discriminatedUnion('publishAllowed', [
  z.strictObject({
    publishAllowed: z.literal(true),
    reference: z.string().trim().min(10).max(500),
  }),
  z.strictObject({
    publishAllowed: z.literal(false),
    reference: z.string().trim().min(3).max(500),
  }),
]);

@Injectable()
export class DataSourceService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const sources = await this.prisma.dataSource.findMany({
      orderBy: { name: 'asc' },
    });
    return { items: sources.map(view) };
  }

  create(admin: AdminContext, input: z.infer<typeof sourceInput>) {
    return this.prisma.$transaction(async (db) => {
      const source = await db.dataSource.create({ data: input });
      await audit(db, admin, 'source.created', {
        objectType: 'data_source',
        objectId: source.id,
      });
      return view(source);
    });
  }

  /**
   * Records that a source gave permission, or that it took it back. Taking it
   * back removes everything from that source from the public directory at once.
   */
  setPermission(
    admin: AdminContext,
    id: string,
    input: z.infer<typeof permissionInput>,
  ) {
    return this.prisma.$transaction(
      async (db) => {
        // Locks out a publication that is running at the same moment.
        await db.$queryRaw`SELECT 1 FROM data_sources WHERE id = ${id}::uuid FOR UPDATE`;
        const before = await db.dataSource.findUnique({ where: { id } });
        if (!before) throw notFound();
        if (before.publishAllowed === input.publishAllowed) {
          throw new Problem(
            409,
            'NOTHING_TO_CHANGE',
            'The permission is already set this way',
          );
        }
        const published = input.publishAllowed
          ? []
          : await db.directoryEntity.findMany({
              where: {
                status: 'PUBLISHED',
                OR: [
                  { sourceId: id },
                  // A post also goes when the name of its officer came from here.
                  {
                    designation: {
                      roleAssignments: { some: { sourceId: id, endsOn: null } },
                    },
                  },
                ],
              },
              select: { id: true },
            });
        for (const entity of published) {
          await db.directoryEntity.update({
            where: { id: entity.id },
            data: { status: 'SUSPENDED', version: { increment: 1 } },
          });
          await db.emergencyListing.updateMany({
            where: { entityId: entity.id },
            data: {
              approvedAt: null,
              approvedById: null,
              offlineEligible: false,
            },
          });
          await audit(db, admin, ACTION.suspended, {
            objectType: 'directory_entity',
            objectId: entity.id,
            reason: 'The source withdrew its permission',
          });
          await enqueueEntityChanged(db, entity.id);
        }
        if (!input.publishAllowed) {
          const duties = { sourceId: id, status: 'PUBLISHED' as const };
          const departments = await db.responsibility.findMany({
            where: duties,
            distinct: ['departmentId'],
            select: { departmentId: true },
          });
          await db.responsibility.updateMany({
            where: duties,
            data: { status: 'SUSPENDED', version: { increment: 1 } },
          });
          for (const { departmentId } of departments)
            await enqueueEntityChanged(db, departmentId);
        }
        const source = await db.dataSource.update({
          where: { id },
          data: {
            publishAllowed: input.publishAllowed,
            permissionReference: input.reference,
          },
        });
        await audit(
          db,
          admin,
          input.publishAllowed
            ? 'source.permission_recorded'
            : 'source.permission_withdrawn',
          {
            objectType: 'data_source',
            objectId: id,
            reason: input.reference,
            metadata: { suspendedListings: published.length },
          },
        );
        return view(source);
      },
      { timeout: 60_000 },
    );
  }
}

const view = (s: DataSource) =>
  compact({
    id: s.id,
    name: s.name,
    kind: s.kind,
    url: s.url,
    permittedUse: s.permittedUse,
    publishAllowed: s.publishAllowed,
    permissionReference: s.permissionReference,
    reviewIntervalDays: s.reviewIntervalDays,
    isActive: s.isActive,
  });
