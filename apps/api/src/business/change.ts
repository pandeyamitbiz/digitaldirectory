import { z } from 'zod';
import { webAddress } from '../admin/listing-input.js';
import { channelHash } from '../common/channel.js';
import { badField } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import type { Prisma } from '../generated/prisma/client.js';

type Db = Prisma.TransactionClient;

const orEmpty = <T extends z.ZodType>(schema: T) =>
  z.union([z.literal(''), schema]);

/**
 * What customers trust a listing for. On a public listing, a change here waits
 * for a check while the old version stays. An empty text clears a value.
 */
export const reviewedShape = {
  name: z.string().trim().min(2).max(200),
  nameHi: orEmpty(z.string().trim().min(2).max(200)),
  categoryIds: z.array(uuid).min(1, 'Choose what the business does').max(10),
  website: orEmpty(webAddress),
  publicPhone: orEmpty(
    z.string().regex(/^\+[1-9]\d{7,14}$/, 'Write the full phone number'),
  ),
  publicEmail: orEmpty(z.email().max(200)),
};
const reviewed = z.object(reviewedShape).partial();
export type ReviewedChange = z.infer<typeof reviewed>;
export const REVIEWED = Object.keys(reviewedShape) as (keyof ReviewedChange)[];

/** The stored change. Written by this code only, so a wrong shape is a bug. */
export const pendingOf = (row: { pendingChange: unknown }): ReviewedChange =>
  row.pendingChange ? reviewed.parse(row.pendingChange) : {};

export const reviewedInclude = {
  entityCategories: { orderBy: { isPrimary: 'desc' } },
  contactChannels: {
    where: {
      visibility: 'PUBLIC',
      branchId: null,
      kind: { in: ['PHONE', 'EMAIL'] },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  },
  organization: true,
} satisfies Prisma.DirectoryEntityInclude;
type Row = Prisma.DirectoryEntityGetPayload<{
  include: typeof reviewedInclude;
}>;

const channel = (row: Row, kind: 'PHONE' | 'EMAIL') =>
  row.contactChannels.find((c) => c.kind === kind);

/** The same fields as they stand on the listing now. */
export const currentValues = (row: Row): Required<ReviewedChange> => ({
  name: row.displayName,
  nameHi: row.displayNameHi ?? '',
  categoryIds: row.entityCategories.map((c) => c.categoryId),
  website: row.organization?.website ?? '',
  publicPhone: channel(row, 'PHONE')?.publicValue ?? '',
  publicEmail: channel(row, 'EMAIL')?.publicValue ?? '',
});

/** Only the first category has a meaning of its own. The rest have no order. */
const sameAs = (value: string | string[] | undefined) =>
  Array.isArray(value)
    ? [value[0], ...value.slice(1).toSorted()].join()
    : value;

/** Leaves out what is the same as on the listing. */
export function realChanges(row: Row, input: ReviewedChange): ReviewedChange {
  const now = currentValues(row);
  return Object.fromEntries(
    REVIEWED.filter(
      (k) => input[k] !== undefined && sameAs(input[k]) !== sameAs(now[k]),
    ).map((k) => [k, input[k]]),
  );
}

export async function checkCategories(db: Db, ids: string[] | undefined) {
  if (!ids) return;
  const found = await db.category.count({
    where: { id: { in: ids }, kind: 'BUSINESS', isActive: true },
  });
  if (found !== new Set(ids).size)
    throw badField('categoryIds', 'Unknown category');
}

/** Puts a checked change on the listing. The caller raises the version and the search update. */
export async function applyChange(
  db: Db,
  row: Row,
  change: ReviewedChange,
  hashKey: string,
): Promise<void> {
  const { id } = row;
  const empty = (v: string | undefined) => (v === '' ? null : v);
  await db.directoryEntity.update({
    where: { id },
    data: { displayName: change.name, displayNameHi: empty(change.nameHi) },
  });
  if (change.website !== undefined)
    await db.organization.update({
      where: { entityId: id },
      data: { website: empty(change.website) },
    });
  if (change.categoryIds) {
    await db.entityCategory.deleteMany({ where: { entityId: id } });
    await db.entityCategory.createMany({
      data: [...new Set(change.categoryIds)].map((categoryId, i) => ({
        entityId: id,
        categoryId,
        isPrimary: i === 0,
      })),
    });
  }
  for (const [kind, value] of [
    ['PHONE', change.publicPhone],
    ['EMAIL', change.publicEmail],
  ] as const) {
    if (value === undefined) continue;
    const old = channel(row, kind);
    if (old) await db.contactChannel.delete({ where: { id: old.id } });
    if (value)
      await db.contactChannel.create({
        data: {
          entityId: id,
          entityType: 'ORGANIZATION',
          kind,
          label: old?.label,
          visibility: 'PUBLIC',
          publicValue: value,
          valueHash: channelHash(value, hashKey),
        },
      });
  }
}
