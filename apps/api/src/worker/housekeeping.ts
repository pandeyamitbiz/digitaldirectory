import { Logger } from '@nestjs/common';
import { DELETION_WAIT_MS } from '../account/account.service.js';
import { eraseAccount } from '../account/erase.js';
import { DAY_MS } from '../account/limits.js';
import { OPEN_CASE } from '../admin/case-state.js';
import type { PrismaClient } from '../generated/prisma/client.js';

const logger = new Logger('Housekeeping');
/** An account this old, with nothing held against it, gets the higher limits. */
const ESTABLISHED_AFTER_MS = 30 * DAY_MS;

/** Regular work on accounts. Safe to run twice, and on several workers at once. */
export async function tidyAccounts(
  prisma: PrismaClient,
  now = new Date(),
): Promise<void> {
  const before = (ms: number) => new Date(now.getTime() - ms);
  await prisma.otpChallenge.deleteMany({
    where: { createdAt: { lt: before(DAY_MS) } },
  });
  await prisma.profileView.deleteMany({
    where: { seenAt: { lt: before(DAY_MS) } },
  });
  // Used tokens stay until they would have run out, so a stolen one is still recognised.
  await prisma.userSession.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.contactRequest.updateMany({
    where: { status: 'PENDING', expiresAt: { lte: now } },
    data: { status: 'EXPIRED' },
  });
  await prisma.user.updateMany({
    where: {
      trustTier: 'NEWLY_VERIFIED',
      status: 'ACTIVE',
      createdAt: { lt: before(ESTABLISHED_AFTER_MS) },
      trustTierChangedAt: { lt: before(ESTABLISHED_AFTER_MS) },
      riskSignals: {
        none: { createdAt: { gt: before(ESTABLISHED_AFTER_MS) } },
      },
      moderationCases: { none: { status: OPEN_CASE } },
      profiles: {
        none: { entity: { moderationCases: { some: { status: OPEN_CASE } } } },
      },
    },
    data: { trustTier: 'ESTABLISHED', trustTierChangedAt: now },
  });
  await eraseDueAccounts(prisma, now);
}

async function eraseDueAccounts(prisma: PrismaClient, now: Date) {
  const due = await prisma.user.findMany({
    where: {
      status: 'DELETION_PENDING',
      deletionRequestedAt: { lte: new Date(now.getTime() - DELETION_WAIT_MS) },
    },
    select: { id: true },
  });
  for (const { id } of due) {
    try {
      await prisma.$transaction(
        async (db) => {
          await db.$queryRaw`SELECT 1 FROM users WHERE id = ${id}::uuid FOR UPDATE`;
          // The person may have signed in again since the list was read.
          const user = await db.user.findUniqueOrThrow({ where: { id } });
          if (user.status !== 'DELETION_PENDING') return;
          await eraseAccount(db, id, { actorType: 'SYSTEM' });
          await db.privacyRequest.updateMany({
            where: { userId: id, type: 'ERASURE', status: 'IN_PROGRESS' },
            data: {
              status: 'COMPLETED',
              resolution: 'Erased after the waiting time',
              completedAt: now,
            },
          });
        },
        { timeout: 60_000 },
      );
    } catch (error) {
      // An open abuse case holds the erasure back. It is tried again on the next run.
      logger.warn(
        JSON.stringify({
          event: 'erasure_waits',
          error: error instanceof Error ? error.name : 'unknown',
        }),
      );
    }
  }
}
