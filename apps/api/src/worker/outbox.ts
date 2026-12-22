import { Logger } from '@nestjs/common';
import type { PrismaClient } from '../generated/prisma/client.js';
import { ENTITY_CHANGED, reindexEntity } from '../search/indexer.js';

/** After this many failures an event stays in the table for a person to look at. */
export const MAX_ATTEMPTS = 8;
const BATCH = 50;

const logger = new Logger('Outbox');

interface OutboxRow {
  id: string;
  topic: string;
  aggregateId: string;
}

/**
 * Processes waiting events and returns how many it took. Each event is locked,
 * handled and marked done in one transaction, so a killed worker loses nothing
 * and several workers can run side by side.
 */
export async function processOutbox(prisma: PrismaClient): Promise<number> {
  let handled = 0;
  for (; handled < BATCH; handled++) {
    let current: OutboxRow | undefined;
    try {
      const more = await prisma.$transaction(async (tx) => {
        [current] = await tx.$queryRaw<OutboxRow[]>`
          SELECT id, topic, aggregate_id AS "aggregateId" FROM outbox_events
          WHERE processed_at IS NULL AND attempts < ${MAX_ATTEMPTS}
          ORDER BY attempts, created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED`;
        if (!current) return false;
        if (current.topic !== ENTITY_CHANGED)
          throw new Error(`Unknown topic ${current.topic}`);
        await reindexEntity(tx, current.aggregateId);
        await tx.outboxEvent.update({
          where: { id: current.id },
          data: { processedAt: new Date() },
        });
        return true;
      });
      if (!more) break;
    } catch (error) {
      if (!current) throw error;
      const { attempts } = await prisma.outboxEvent.update({
        where: { id: current.id },
        data: { attempts: { increment: 1 } },
      });
      logger.error(
        JSON.stringify({
          event: current.id,
          topic: current.topic,
          attempts,
          error: error instanceof Error ? error.name : 'unknown',
        }),
      );
    }
  }
  return handled;
}

/** Queues listings whose last badge has expired, so "verified only" stops finding them. */
export async function enqueueExpiredBadges(
  prisma: PrismaClient,
): Promise<number> {
  return prisma.$executeRaw`
    INSERT INTO outbox_events (id, topic, aggregate_id, payload)
    SELECT gen_random_uuid(), ${ENTITY_CHANGED}, d.entity_id, '{}'::jsonb
    FROM search_documents d
    WHERE d.is_verified
      AND NOT EXISTS (
        SELECT 1 FROM verification_records v
        WHERE v.entity_id = d.entity_id AND v.status = 'VERIFIED' AND (v.expires_at IS NULL OR v.expires_at > now()))
      AND NOT EXISTS (
        SELECT 1 FROM outbox_events o WHERE o.aggregate_id = d.entity_id AND o.processed_at IS NULL)`;
}
