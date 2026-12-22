import type { Prisma } from '../generated/prisma/client.js';

type Db = Prisma.TransactionClient;

export const ENTITY_CHANGED = 'entity.changed';

/** Call in the same transaction as the change, so an index update can never be lost. */
export async function enqueueEntityChanged(
  db: Db,
  entityId: string,
): Promise<void> {
  await db.outboxEvent.create({
    data: { topic: ENTITY_CHANGED, aggregateId: entityId, payload: {} },
  });
}

/** Rebuilds the search copy of one listing, or removes it when the listing is no longer public. */
export async function reindexEntity(db: Db, entityId: string): Promise<void> {
  const entity = await db.directoryEntity.findUnique({
    where: { id: entityId },
    include: {
      location: true,
      entityCategories: { include: { category: true } },
      services: { where: { isActive: true } },
      emergencyListing: { include: { category: true } },
      department: {
        include: {
          responsibilities: {
            where: { status: 'PUBLISHED' },
            include: { category: true },
          },
        },
      },
      designation: { include: { department: { include: { entity: true } } } },
      verificationRecords: { where: { status: 'VERIFIED' } },
    },
  });

  // Profiles need consent checks that arrive with accounts, so this release never indexes them.
  const searchable =
    entity?.status === 'PUBLISHED' &&
    entity.type !== 'PROFILE' &&
    (!entity.emergencyListing || entity.emergencyListing.approvedAt !== null);
  if (!entity || !searchable) {
    await db.searchDocument.deleteMany({ where: { entityId } });
    return;
  }

  const duties = entity.department?.responsibilities ?? [];
  const categories = [
    ...entity.entityCategories.map((c) => c.category),
    ...(entity.emergencyListing ? [entity.emergencyListing.category] : []),
    ...duties.map((d) => d.category),
  ];
  const parent = entity.designation?.department.entity;
  const now = new Date();
  const document = {
    entityType: entity.type,
    title: entity.displayName,
    titleHi: entity.displayNameHi,
    body: join([
      entity.summary,
      parent?.displayName,
      ...categories.map((c) => c.name),
      ...entity.services.map((s) => s.name),
      ...duties.map((d) => d.title),
    ]),
    bodyHi: join([
      entity.summaryHi,
      parent?.displayNameHi,
      ...categories.map((c) => c.nameHi),
      ...entity.services.map((s) => s.nameHi),
      ...duties.map((d) => d.titleHi),
    ]),
    categoryIds: [
      ...new Set([
        ...categories.map((c) => c.id),
        ...entity.services.flatMap((s) => s.categoryId ?? []),
      ]),
    ],
    locationPath: entity.location?.path,
    isGuestVisible: true,
    isVerified: entity.verificationRecords.some(
      (v) => !v.expiresAt || v.expiresAt > now,
    ),
    freshnessAt: entity.lastVerifiedAt,
    indexedAt: now,
  };
  await db.searchDocument.upsert({
    where: { entityId },
    create: { entityId, ...document },
    update: document,
  });
}

const join = (parts: (string | null | undefined)[]) =>
  [...new Set(parts.filter(Boolean))].join(' | ');
