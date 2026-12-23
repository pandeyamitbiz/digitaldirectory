import { Injectable } from '@nestjs/common';
import { CursorService } from '../common/cursor.js';
import { compact, locationRef } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MAX_ATTEMPTS } from '../worker/outbox.js';
import type { AdminContext } from './admin-context.js';
import { audit } from './audit.js';
import {
  OPEN_CASE,
  OPEN_CLAIM,
  OPEN_PRIVACY,
  OPEN_VERIFICATION,
} from './case-state.js';
import { PERMISSIONS, type Permission } from './roles.js';

export interface AuditFilter {
  action?: string;
  actorId?: string;
  objectId?: string;
}

@Injectable()
export class OverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
  ) {}

  async me(admin: AdminContext) {
    const paths = admin.grants.flatMap((g) => g.locationPath ?? []);
    const places = await this.prisma.location.findMany({
      where: { path: { in: paths } },
    });
    return {
      id: admin.id,
      fullName: admin.fullName,
      roles: [...new Set(admin.grants.map((g) => g.role))],
      permissions: (Object.keys(PERMISSIONS) as Permission[]).filter((p) =>
        admin.can(p),
      ),
      scopeLocations: places.map(locationRef),
    };
  }

  async dashboard(admin: AdminContext) {
    const now = new Date();
    const scope: Prisma.DirectoryEntityWhereInput = {
      AND: [admin.entityScope('dashboard.view'), { type: { not: 'PROFILE' } }],
    };
    const queue = async (
      where: Prisma.DirectoryEntityWhereInput,
      field: 'updatedAt' | 'nextReviewAt',
    ) => {
      const found = await this.prisma.directoryEntity.aggregate({
        where: { AND: [scope, where] },
        _count: true,
        _min: { [field]: true },
      });
      return compact({
        count: found._count,
        oldest: (found._min as Record<string, Date | null>)[
          field
        ]?.toISOString(),
      });
    };
    const free = <K extends string>(field: K) =>
      [{ [field]: null }, { [field]: admin.id }] as Record<K, string | null>[];
    const published = (where: Prisma.DirectoryEntityWhereInput) =>
      this.prisma.directoryEntity.count({
        where: { AND: [scope, { status: 'PUBLISHED' }, where] },
      });
    const [
      emergency,
      review,
      due,
      imports,
      duties,
      dutiesDue,
      helplines,
      offices,
      organizations,
      waiting,
      failed,
      cases,
      verifications,
      claims,
      privacyRequests,
      users,
    ] = await Promise.all([
      queue(
        { status: 'PENDING_REVIEW', emergencyListing: { isNot: null } },
        'updatedAt',
      ),
      queue({ status: 'PENDING_REVIEW', emergencyListing: null }, 'updatedAt'),
      queue(
        { status: 'PUBLISHED', nextReviewAt: { lte: now } },
        'nextReviewAt',
      ),
      this.prisma.dataImport.aggregate({
        where: { status: { in: ['SUBMITTED', 'IN_REVIEW'] } },
        _count: true,
        _min: { createdAt: true },
      }),
      this.prisma.responsibility.count({
        where: { status: 'PENDING_REVIEW', department: { entity: scope } },
      }),
      this.prisma.responsibility.count({
        where: {
          status: 'PUBLISHED',
          nextReviewAt: { lte: now },
          department: { entity: scope },
        },
      }),
      published({ emergencyListing: { isNot: null } }),
      published({ type: { in: ['DEPARTMENT', 'DESIGNATION'] } }),
      published({ type: 'ORGANIZATION' }),
      this.prisma.outboxEvent.aggregate({
        where: { processedAt: null, attempts: { lt: MAX_ATTEMPTS } },
        _count: true,
        _min: { createdAt: true },
      }),
      this.prisma.outboxEvent.count({
        where: { processedAt: null, attempts: { gte: MAX_ATTEMPTS } },
      }),
      // A queue shows only to people who work on it, and counts what they may open.
      admin.can('moderation.review')
        ? this.prisma.moderationCase.aggregate({
            where: { status: OPEN_CASE, OR: free('assigneeId') },
            _count: true,
            _min: { createdAt: true },
          })
        : undefined,
      admin.can('verification.review')
        ? this.prisma.verificationRecord.aggregate({
            where: { status: OPEN_VERIFICATION, OR: free('reviewerId') },
            _count: true,
            _min: { createdAt: true },
          })
        : undefined,
      admin.can('verification.review')
        ? this.prisma.businessClaim.aggregate({
            where: { status: OPEN_CLAIM },
            _count: true,
            _min: { createdAt: true },
          })
        : undefined,
      admin.can('privacy.manage')
        ? this.prisma.privacyRequest.aggregate({
            where: { status: OPEN_PRIVACY },
            _count: true,
            _min: { createdAt: true },
          })
        : undefined,
      admin.can('user.view')
        ? this.prisma.user.count({ where: { status: { not: 'DELETED' } } })
        : undefined,
    ]);
    const total = (
      found: { _count: number; _min: { createdAt: Date | null } } | undefined,
    ) =>
      found &&
      compact({
        count: found._count,
        oldest: found._min.createdAt?.toISOString(),
      });
    return {
      queues: compact({
        emergency,
        review,
        dueForReview: due,
        responsibilities: { count: duties },
        responsibilitiesDue: { count: dutiesDue },
        imports: compact({
          count: imports._count,
          oldest: imports._min.createdAt?.toISOString(),
        }),
        cases: total(cases),
        verifications: total(verifications),
        claims: total(claims),
        privacyRequests: total(privacyRequests),
      }),
      metrics: compact({ helplines, offices, organizations, users }),
      health: compact({
        searchUpdatesWaiting: waiting._count,
        oldestUpdate: waiting._min.createdAt?.toISOString(),
        searchUpdatesFailed: failed,
      }),
    };
  }

  async auditLog(
    admin: AdminContext,
    filter: AuditFilter,
    cursor: string | undefined,
    limit: number,
  ) {
    const offset = this.cursors.decode(cursor, filter);
    const entries = await this.prisma.auditLog.findMany({
      where: filter,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: offset,
      take: limit + 1,
    });
    // One entry for each look, not for each page.
    if (!cursor)
      await audit(this.prisma, admin, 'audit.viewed', {
        objectType: 'audit_log',
        metadata: { ...filter },
      });
    const page = entries.slice(0, limit);
    const people = new Map(
      (
        await this.prisma.adminUser.findMany({
          where: { id: { in: page.flatMap((e) => e.actorId ?? []) } },
          select: { id: true, fullName: true },
        })
      ).map((a) => [a.id, a.fullName]),
    );
    return compact({
      items: page.map((e) =>
        compact({
          id: e.id,
          actorType: e.actorType,
          actorId: e.actorId,
          actorName: e.actorId ? people.get(e.actorId) : undefined,
          action: e.action,
          objectType: e.objectType,
          objectId: e.objectId,
          reason: e.reason,
          createdAt: e.createdAt.toISOString(),
        }),
      ),
      nextCursor:
        entries.length > limit
          ? this.cursors.encode(offset + limit, filter)
          : undefined,
    });
  }
}
