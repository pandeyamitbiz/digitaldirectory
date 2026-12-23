import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { EDITORS } from '../business/access.js';
import {
  applyChange,
  currentValues,
  pendingOf,
  reviewedInclude,
} from '../business/change.js';
import { CursorService } from '../common/cursor.js';
import { notFound } from '../common/problem.js';
import { CONFIG, type AppEnv } from '../config.js';
import { notifyBusiness } from '../contact/notification.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import type { AdminContext } from './admin-context.js';
import { audit } from './audit.js';
import { wrongState } from './moderation.service.js';
import { type Paging, pageOf } from './paging.js';
import { ACTION, isOfficial } from './review.js';

export const changeDecision = z.strictObject({
  decision: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().trim().min(3, 'Say why in a few words').max(500),
  /** When the change was last edited, so nobody approves something they did not see. */
  changedAt: z.iso.datetime({ offset: true }),
});

const include = {
  ...reviewedInclude,
  source: true,
  emergencyListing: true,
} satisfies Prisma.DirectoryEntityInclude;
type Row = Prisma.DirectoryEntityGetPayload<{ include: typeof include }>;

/** Changes that owners made to public listings. The listing stays as it was until someone agrees. */
@Injectable()
export class BusinessChangeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  list(admin: AdminContext, paging: Paging) {
    return pageOf(
      this.cursors,
      { businessChanges: true },
      paging,
      (window) =>
        this.prisma.directoryEntity.findMany({
          where: this.waiting(admin),
          include,
          orderBy: [
            { organization: { pendingChangeAt: 'asc' } },
            { id: 'asc' },
          ],
          ...window,
        }),
      view,
    );
  }

  async decide(
    admin: AdminContext,
    id: string,
    input: z.infer<typeof changeDecision>,
  ) {
    await this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM directory_entities WHERE id = ${id}::uuid FOR UPDATE`;
      const row = await db.directoryEntity.findFirst({
        where: { AND: [this.waiting(admin), { id }] },
        include,
      });
      if (!row) throw notFound();
      const { pendingChangeAt } = row.organization!;
      if (pendingChangeAt!.getTime() !== Date.parse(input.changedAt))
        throw wrongState('The owner changed this again. Load it once more.');
      if (input.decision === 'APPROVE') {
        if (isOfficial(row))
          throw wrongState(
            'This listing is official now. Change it by hand, so two people agree.',
          );
        await applyChange(
          db,
          row,
          pendingOf(row.organization!),
          this.config.CHANNEL_HASH_KEY,
        );
      }
      await db.organization.update({
        where: { entityId: id },
        data: { pendingChange: Prisma.DbNull, pendingChangeAt: null },
      });
      await db.directoryEntity.update({
        where: { id },
        data: { version: { increment: 1 } },
      });
      await audit(
        db,
        admin,
        input.decision === 'APPROVE' ? ACTION.updated : 'entity.change_refused',
        {
          objectType: 'directory_entity',
          objectId: id,
          reason: input.reason,
          metadata: {
            before: currentValues(row),
            asked: pendingOf(row.organization!),
          },
        },
      );
      await enqueueEntityChanged(db, id);
      await notifyBusiness(
        db,
        id,
        EDITORS,
        'business_reviewed',
        `/account/businesses/${id}`,
      );
    });
  }

  private waiting = (admin: AdminContext) =>
    ({
      AND: [
        admin.entityScope('listing.publish'),
        { organization: { pendingChangeAt: { not: null } } },
      ],
    }) satisfies Prisma.DirectoryEntityWhereInput;
}

const view = (row: Row) => ({
  id: row.id,
  displayName: row.displayName,
  current: currentValues(row),
  change: pendingOf(row.organization!),
  changedAt: row.organization!.pendingChangeAt!.toISOString(),
});
