import type { Prisma } from '../generated/prisma/client.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import type { AdminContext } from './admin-context.js';
import { audit } from './audit.js';
import { ACTION } from './review.js';

/** Takes one listing out of the public directory, search and the offline copy. */
export async function suspendEntity(
  db: Prisma.TransactionClient,
  admin: AdminContext,
  id: string,
  reason: string,
): Promise<void> {
  await db.directoryEntity.update({
    where: { id },
    data: { status: 'SUSPENDED', version: { increment: 1 } },
  });
  await db.emergencyListing.updateMany({
    where: { entityId: id },
    data: { approvedAt: null, approvedById: null, offlineEligible: false },
  });
  await audit(db, admin, ACTION.suspended, {
    objectType: 'directory_entity',
    objectId: id,
    reason,
  });
  await enqueueEntityChanged(db, id);
}
