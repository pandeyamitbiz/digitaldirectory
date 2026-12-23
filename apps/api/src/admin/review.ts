import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { EntityType } from '../generated/prisma/enums.js';

type Db = Prisma.TransactionClient;

const DAY_MS = 24 * 60 * 60 * 1000;
const OFFICIAL_TYPES: EntityType[] = ['DEPARTMENT', 'DESIGNATION', 'HELPLINE'];

export const ACTION = {
  created: 'entity.created',
  updated: 'entity.updated',
  checked: 'entity.checked',
  published: 'entity.published',
  suspended: 'entity.suspended',
  removed: 'entity.removed',
  returned: 'entity.returned',
} as const;

export type Decision = 'PUBLISH' | 'SUSPEND' | 'REMOVE' | 'RETURN';

/** What each decision other than publishing does. */
export const DECISIONS = {
  SUSPEND: ['SUSPENDED', ACTION.suspended],
  REMOVE: ['REMOVED', ACTION.removed],
  RETURN: ['DRAFT', ACTION.returned],
} as const;

export type PublishBlock =
  | 'SOURCE_REQUIRED'
  | 'SOURCE_NOT_PERMITTED'
  | 'CHECK_REQUIRED'
  | 'SECOND_PERSON_REQUIRED'
  | 'DETAILS_REQUIRED';

export const BLOCK_TITLES: Record<PublishBlock, string> = {
  SOURCE_REQUIRED: 'An official record needs a source',
  SOURCE_NOT_PERMITTED: 'The source has not given permission to publish',
  CHECK_REQUIRED: 'Another person must check this first',
  SECOND_PERSON_REQUIRED:
    'You changed this record, so someone else must publish it',
  DETAILS_REQUIRED: 'Fill in the emergency details first',
};

export interface ReviewSubject {
  id: string;
  type: EntityType;
  source: {
    kind: string;
    publishAllowed: boolean;
    reviewIntervalDays: number;
  } | null;
  emergencyListing: object | null;
}

const isOfficialSource = (source: { kind: string } | null) =>
  Boolean(source?.kind.startsWith('OFFICIAL'));

/** Records that need two people. Every emergency contact is one, also a private ambulance. */
export const isOfficial = (
  e: Pick<ReviewSubject, 'type' | 'source' | 'emergencyListing'>,
) =>
  OFFICIAL_TYPES.includes(e.type) ||
  e.emergencyListing !== null ||
  isOfficialSource(e.source);

/** Taking the official source away would also take the second person away. */
export const losesOfficialSource = (
  before: { kind: string } | null,
  after: { kind: string } | null,
) => isOfficialSource(before) && !isOfficialSource(after);

/**
 * Why this person cannot publish this listing now. Empty means they can.
 *
 * The audit log is the record of who did what, because nobody can edit it.
 * Work counts from the last publication. An official record needs someone else
 * to have entered or checked it. A helpline needs a check by someone else that
 * is newer than every change. Whoever uploaded an import counts as an editor of
 * the records it created, also when someone else applied it.
 */
export async function publishBlocks(
  db: Db,
  entity: ReviewSubject,
  adminId: string,
): Promise<PublishBlock[]> {
  const blocks: PublishBlock[] = [];
  if (!entity.source && isOfficial(entity)) blocks.push('SOURCE_REQUIRED');
  if (entity.source && !entity.source.publishAllowed)
    blocks.push('SOURCE_NOT_PERMITTED');
  if (entity.type === 'HELPLINE' && !entity.emergencyListing)
    blocks.push('DETAILS_REQUIRED');
  if (!isOfficial(entity)) return blocks;

  const history = await db.auditLog.findMany({
    where: {
      objectId: entity.id,
      action: {
        in: [ACTION.created, ACTION.updated, ACTION.checked, ACTION.published],
      },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { action: true, actorId: true, metadata: true },
  });
  const work = history.slice(
    history.findLastIndex((h) => h.action === ACTION.published) + 1,
  );
  const edits = work.filter((h) => h.action !== ACTION.checked);
  if (
    edits.some(
      (h) => h.actorId === adminId || importedBy(h.metadata) === adminId,
    )
  )
    blocks.push('SECOND_PERSON_REQUIRED');

  const lastEdit = work.findLastIndex((h) => h.action !== ACTION.checked);
  const counted = entity.emergencyListing ? work.slice(lastEdit + 1) : work;
  if (!counted.some((h) => h.actorId && h.actorId !== adminId))
    blocks.push('CHECK_REQUIRED');
  return blocks;
}

const importedBy = (metadata: unknown) =>
  (metadata as { importedById?: string } | null)?.importedById;

/** Helplines every 30 days, other official records every 90, the rest as their source says. */
export function nextReview(entity: ReviewSubject, from: Date): Date {
  const days = entity.emergencyListing
    ? 30
    : isOfficial(entity)
      ? 90
      : (entity.source?.reviewIntervalDays ?? 180);
  return new Date(from.getTime() + days * DAY_MS);
}

/** What happened to a record, newest first, with the names of the people. */
export async function historyOf(db: Db, objectId: string) {
  const history = await db.auditLog.findMany({
    where: { objectId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 50,
  });
  const people = await db.adminUser.findMany({
    where: { id: { in: history.flatMap((h) => h.actorId ?? []) } },
    select: { id: true, fullName: true },
  });
  const names = new Map(people.map((p) => [p.id, p.fullName]));
  return history.map((h) =>
    compact({
      action: h.action,
      actorName: h.actorId ? names.get(h.actorId) : undefined,
      reason: h.reason,
      createdAt: h.createdAt.toISOString(),
    }),
  );
}
