import type { Prisma } from '../generated/prisma/client.js';
import {
  permittedFields,
  profileInclude,
  type ProfileRow,
} from '../people/profile-view.js';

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
  const person = await db.directoryEntity.findUnique({
    where: { id: entityId, type: 'PROFILE' },
    include: profileInclude,
  });
  if (person) return reindexPerson(db, person);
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

  const searchable =
    entity?.status === 'PUBLISHED' &&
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

/** Holds only what the person shows to every signed-in account. */
async function reindexPerson(db: Db, row: ProfileRow): Promise<void> {
  if (row.status !== 'PUBLISHED' || !row.isDiscoverable) {
    await db.searchDocument.deleteMany({ where: { entityId: row.id } });
    return;
  }
  const f = permittedFields(row, 'STRANGER');
  const areas = f.areas.length ? f.areas : f.location ? [f.location] : [];
  const now = new Date();
  const document = {
    entityType: row.type,
    title: row.displayName,
    body: join([
      f.profile.headline,
      f.profile.profession,
      f.summary,
      ...f.skills.map((s) => s.name),
      ...f.categories.map((c) => c.name),
      ...f.services.map((s) => s.name),
      ...(f.profile.qualifications ?? []),
    ]),
    bodyHi: join([
      ...f.skills.map((s) => s.nameHi),
      ...f.categories.map((c) => c.nameHi),
      ...f.services.map((s) => s.nameHi),
    ]),
    categoryIds: f.categories.map((c) => c.id),
    skillIds: f.skills.map((s) => s.id),
    languageCodes: f.profile.languages ?? [],
    areaPaths: areas.map((a) => a.path),
    isGuestVisible: false,
    isVerified: row.verificationRecords.some(
      (v) => !v.expiresAt || v.expiresAt > now,
    ),
    freshnessAt: row.lastVerifiedAt,
    indexedAt: now,
  };
  await db.searchDocument.upsert({
    where: { entityId: row.id },
    create: { entityId: row.id, ...document },
    update: document,
  });
}

const join = (parts: (string | null | undefined)[]) =>
  [...new Set(parts.filter(Boolean))].join(' | ');
