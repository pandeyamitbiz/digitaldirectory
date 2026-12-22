import { setTimeout as sleep } from 'node:timers/promises';
import { Logger } from '@nestjs/common';
import { loadConfig } from '../config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueExpiredBadges, processOutbox } from './outbox.js';

const IDLE_MS = 2000;
const BADGE_CHECK_MS = 10 * 60 * 1000;
const logger = new Logger('Worker');
const prisma = new PrismaService(loadConfig());
const stop = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => stop.abort());

logger.log('Started');
let badgesCheckedAt = 0;
while (!stop.signal.aborted) {
  let handled = 0;
  try {
    if (Date.now() - badgesCheckedAt > BADGE_CHECK_MS) {
      await enqueueExpiredBadges(prisma);
      badgesCheckedAt = Date.now();
    }
    handled = await processOutbox(prisma);
  } catch (error) {
    logger.error(
      `Outbox run failed: ${error instanceof Error ? error.name : 'unknown'}`,
    );
  }
  if (!handled)
    await sleep(IDLE_MS, undefined, { signal: stop.signal }).catch(
      () => undefined,
    );
}
await prisma.$disconnect();
logger.log('Stopped');
