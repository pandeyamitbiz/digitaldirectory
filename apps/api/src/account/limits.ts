import type { Prisma } from '../generated/prisma/client.js';
import type { UserContext } from './user-context.js';

type Db = Prisma.TransactionClient;

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Limits belong to the portal's "Risk and limits" page. A missing one means nothing is allowed. */
async function limitFor(
  db: Db,
  user: UserContext,
  key: 'contact_requests_per_day' | 'people_seen_per_day',
): Promise<number> {
  const limit = await db.abuseLimit.findUnique({
    where: { tier_key: { tier: user.trustTier, key } },
  });
  return limit?.value ?? 0;
}

/** Requests left in the last 24 hours, and when the next one comes free. */
export async function requestQuota(db: Db, user: UserContext) {
  const limit = await limitFor(db, user, 'contact_requests_per_day');
  const recent = await db.contactRequest.findMany({
    where: {
      requesterId: user.id,
      createdAt: { gt: new Date(Date.now() - DAY_MS) },
    },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
    take: Math.max(limit, 1),
  });
  const blocking = recent[limit - 1];
  return {
    left: user.status === 'ACTIVE' ? Math.max(0, limit - recent.length) : 0,
    limit,
    nextAt: new Date((blocking?.createdAt.getTime() ?? Date.now()) + DAY_MS),
  };
}

export const peopleLimit = (db: Db, user: UserContext) =>
  limitFor(db, user, 'people_seen_per_day');
