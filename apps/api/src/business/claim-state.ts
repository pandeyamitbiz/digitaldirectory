import { OPEN_CLAIM } from '../admin/case-state.js';
import type { Prisma } from '../generated/prisma/client.js';

type Db = Prisma.TransactionClient;

/** Sets what a business without an owner shows, after a claim about it ended. */
export async function settleClaimState(db: Db, organizationId: string) {
  const waiting = await db.businessClaim.count({
    where: { organizationId, status: OPEN_CLAIM },
  });
  await db.organization.updateMany({
    where: { entityId: organizationId, claimState: { not: 'CLAIMED' } },
    data: { claimState: waiting ? 'CLAIM_PENDING' : 'UNCLAIMED' },
  });
}
