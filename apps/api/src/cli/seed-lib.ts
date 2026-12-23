import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { channelHash } from '../common/channel.js';
import { normalizeText } from '../common/text.js';
import type { Prisma } from '../generated/prisma/client.js';
import type {
  CategoryKind,
  ChannelKind,
  EmergencyClass,
  EntityStatus,
  EntityType,
  LocationType,
  OrganizationKind,
} from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const DATA = new URL('../../../../data/', import.meta.url);

type Db = Prisma.TransactionClient;

interface LocationSeed {
  slug: string;
  parent?: string;
  type: LocationType;
  name: string;
  nameHi?: string;
  pincode?: string;
  isEnabled?: boolean;
  sourceKey?: string;
}
interface CategorySeed {
  slug: string;
  parent?: string;
  name: string;
  nameHi: string;
  icon: string;
  aliases: string[];
}
interface SkillSeed {
  slug: string;
  category: string;
  name: string;
  nameHi: string;
  aliases: string[];
}
interface SourceSeed {
  name: string;
  kind: string;
  url?: string;
}
interface ChannelSeed {
  kind: ChannelKind;
  value: string;
  label?: string;
}
interface EntitySeed {
  slug: string;
  name: string;
  nameHi?: string;
  summary?: string;
  summaryHi?: string;
  location?: string | null;
  channels: ChannelSeed[];
}
interface CandidateSeed extends Omit<EntitySeed, 'channels'> {
  category: string;
  phone: string;
  isNational: boolean;
  sortOrder: number;
  source: SourceSeed;
  reviewNote: string;
}
interface SampleSeed {
  source: SourceSeed;
  locations: LocationSeed[];
  departments: (EntitySeed & {
    complaintProcedure: string;
    complaintProcedureHi: string;
    designations: {
      slug: string;
      title: string;
      titleHi: string;
      channels: ChannelSeed[];
      officer: string;
      reportsTo?: string;
    }[];
    responsibilities: {
      category: string;
      title: string;
      titleHi: string;
      designation: string;
      jurisdiction: string;
      procedure: string;
      procedureHi: string;
      escalation: [designation: string, afterDays: number | null][];
    }[];
  })[];
  businesses: (EntitySeed & {
    kind: OrganizationKind;
    categories: string[];
    address: string;
    services: [
      name: string,
      nameHi: string,
      min: number | null,
      max: number | null,
    ][];
    hours: { dayOfWeek: number; opensMinute: number; closesMinute: number }[];
    verified?: boolean;
  })[];
  emergency: (EntitySeed & {
    category: string;
    isNational?: boolean;
    is24x7: boolean;
    serviceClass: EmergencyClass;
  })[];
}

/** The same slug always gets the same id, so loading a file twice changes nothing. */
export function seedId(kind: string, slug: string): string {
  const h = createHash('sha256')
    .update(`digitaldirectory:${kind}:${slug}`)
    .digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const id = {
  location: (slug: string) => seedId('location', slug),
  category: (kind: CategoryKind, slug: string) =>
    seedId(`category:${kind}`, slug),
  entity: (slug: string) => seedId('entity', slug),
  source: (s: SourceSeed) => seedId('source', s.name),
};

/** Every way to write a name, once each. */
function terms(item: { name: string; nameHi: string; aliases: string[] }) {
  const byText = new Map(
    [item.name, item.nameHi, ...item.aliases].map((t) => [normalizeText(t), t]),
  );
  return [...byText].map(([normalizedTerm, term]) => ({
    term,
    normalizedTerm,
    locale: /\p{Script=Devanagari}/u.test(term) ? 'hi' : 'en',
  }));
}

const read = async <T>(file: string): Promise<T> =>
  JSON.parse(await readFile(new URL(file, DATA), 'utf8')) as T;

export class Seeder {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hashKey: string,
    private readonly now = new Date(),
  ) {}

  /**
   * Adds categories that are missing. One that exists belongs to the portal, so
   * running the seed again never undoes what an administrator changed there.
   */
  async taxonomy() {
    const tree = await read<Record<CategoryKind, CategorySeed[]>>(
      'taxonomy/categories.json',
    );
    await this.prisma.$transaction(async (db) => {
      for (const [kind, categories] of Object.entries(tree) as [
        CategoryKind,
        CategorySeed[],
      ][]) {
        for (const [sortOrder, c] of categories.entries()) {
          const categoryId = id.category(kind, c.slug);
          const data = {
            name: c.name,
            nameHi: c.nameHi,
            icon: c.icon,
            sortOrder,
            parentId: c.parent ? id.category(kind, c.parent) : null,
          };
          const existing = await db.category.findFirst({
            where: { OR: [{ id: categoryId }, { kind, slug: c.slug }] },
          });
          if (existing) continue;
          await db.category.create({
            data: { id: categoryId, kind, slug: c.slug, ...data },
          });
          await db.termAlias.createMany({
            data: terms(c).map((t) => ({ ...t, categoryId })),
          });
        }
      }
    });
    await this.skills();
  }

  /** What people can offer. Like categories, an existing one is left alone. */
  private async skills() {
    const list = await read<SkillSeed[]>('taxonomy/skills.json');
    await this.prisma.$transaction(async (db) => {
      for (const s of list) {
        const skillId = seedId('skill', s.slug);
        if (
          await db.skill.findFirst({
            where: { OR: [{ id: skillId }, { slug: s.slug }] },
          })
        )
          continue;
        const category = await db.category.findFirst({
          where: { kind: 'BUSINESS', slug: s.category },
        });
        await db.skill.create({
          data: {
            id: skillId,
            slug: s.slug,
            name: s.name,
            nameHi: s.nameHi,
            categoryId: category?.id,
          },
        });
        await db.termAlias.createMany({
          data: terms(s).map((t) => ({ ...t, skillId })),
        });
      }
    });
  }

  async officialLocations() {
    const { locations } = await read<{ locations: LocationSeed[] }>(
      'official/locations.json',
    );
    await this.locations(locations);
  }

  /** Loads candidate numbers as PENDING_REVIEW. A live, approved listing is never touched. */
  async emergencyCandidates(): Promise<number> {
    const { candidates } = await read<{ candidates: CandidateSeed[] }>(
      'official/emergency-candidates.json',
    );
    let added = 0;
    for (const c of candidates) {
      if (
        await this.prisma.directoryEntity.findUnique({
          where: { id: id.entity(c.slug) },
        })
      )
        continue;
      await this.prisma.$transaction(async (db) => {
        await this.source(db, c.source, 90, 'To be confirmed by the reviewer');
        const entityId = await this.entity(
          db,
          'HELPLINE',
          'PENDING_REVIEW',
          { ...c, channels: [{ kind: 'PHONE', value: c.phone }] },
          c.source,
        );
        await db.emergencyListing.create({
          data: {
            entityId,
            categoryId: id.category('EMERGENCY', c.category),
            serviceClass: 'OFFICIAL',
            isNational: c.isNational,
            sortOrder: c.sortOrder,
          },
        });
        await db.auditLog.create({
          data: {
            actorType: 'SYSTEM',
            action: 'emergency.candidate_loaded',
            objectType: 'directory_entity',
            objectId: entityId,
            reason: c.reviewNote,
          },
        });
      });
      added++;
    }
    return added;
  }

  async sample() {
    const file = await read<SampleSeed>('sample/directory.json');
    await this.locations(file.locations);
    await this.prisma.$transaction(
      async (db) => {
        await this.source(
          db,
          file.source,
          365,
          'Development and demos only',
          'Invented for this project',
        );
        for (const d of file.departments)
          await this.department(db, d, file.source);
        for (const b of file.businesses)
          await this.business(db, b, file.source);
        for (const e of file.emergency) {
          const entityId = await this.entity(
            db,
            'HELPLINE',
            'PUBLISHED',
            e,
            file.source,
          );
          const data = {
            categoryId: id.category('EMERGENCY', e.category),
            serviceClass: e.serviceClass,
            isNational: e.isNational ?? false,
            is24x7: e.is24x7,
            offlineEligible: e.serviceClass === 'OFFICIAL',
            approvedAt: this.now,
          };
          await db.emergencyListing.upsert({
            where: { entityId },
            create: { entityId, ...data },
            update: data,
          });
        }
      },
      { timeout: 60_000 },
    );
  }

  private async locations(locations: LocationSeed[]) {
    for (const l of locations) {
      const locationId = id.location(l.slug);
      const parent = l.parent
        ? await this.prisma.location.findUniqueOrThrow({
            where: { id: id.location(l.parent) },
          })
        : null;
      const data = {
        parentId: parent?.id ?? null,
        type: l.type,
        name: l.name,
        nameHi: l.nameHi,
        pincode: l.pincode,
        sourceKey: l.sourceKey,
        path: `${parent?.path ?? '/'}${locationId}/`,
      };
      // isEnabled is set once: afterwards it belongs to whoever runs the directory.
      await this.prisma.location.upsert({
        where: { id: locationId },
        create: { id: locationId, isEnabled: l.isEnabled ?? false, ...data },
        update: data,
      });
    }
  }

  private async source(
    db: Db,
    s: SourceSeed,
    reviewIntervalDays: number,
    permittedUse: string,
    permissionReference?: string,
  ) {
    const data = {
      name: s.name,
      kind: s.kind,
      url: s.url,
      reviewIntervalDays,
      permittedUse,
    };
    const permission = permissionReference
      ? { publishAllowed: true, permissionReference }
      : {};
    await db.dataSource.upsert({
      where: { id: id.source(s) },
      // For real sources, permission is recorded by people in the portal. The seed never grants it.
      create: { id: id.source(s), ...data, ...permission },
      update: { ...data, ...permission },
    });
  }

  private async entity(
    db: Db,
    type: EntityType,
    status: EntityStatus,
    e: EntitySeed,
    source: SourceSeed,
  ): Promise<string> {
    const entityId = id.entity(e.slug);
    const published = status === 'PUBLISHED';
    const data = {
      type,
      status,
      displayName: e.name,
      displayNameHi: e.nameHi,
      summary: e.summary,
      summaryHi: e.summaryHi,
      locationId: e.location ? id.location(e.location) : null,
      isDiscoverable: published,
      sourceId: id.source(source),
      sourceReference: source.url,
      sourceCollectedAt: this.now,
      ...(published
        ? {
            publishedAt: this.now,
            lastVerifiedAt: this.now,
            nextReviewAt: new Date(this.now.getTime() + 180 * DAY_MS),
          }
        : {}),
    };
    await db.directoryEntity.upsert({
      where: { id: entityId },
      create: { id: entityId, slug: e.slug, ...data },
      update: data,
    });
    await db.contactChannel.deleteMany({ where: { entityId } });
    await db.contactChannel.createMany({
      data: e.channels.map((c, i) => ({
        id: seedId('channel', `${e.slug}:${i}`),
        entityId,
        entityType: type,
        kind: c.kind,
        label: c.label,
        visibility: 'PUBLIC',
        publicValue: c.value,
        valueHash: channelHash(c.value, this.hashKey),
        lastConfirmedAt: published ? this.now : null,
      })),
    });
    await enqueueEntityChanged(db, entityId);
    return entityId;
  }

  private async department(
    db: Db,
    d: SampleSeed['departments'][number],
    source: SourceSeed,
  ) {
    const departmentId = await this.entity(
      db,
      'DEPARTMENT',
      'PUBLISHED',
      d,
      source,
    );
    const details = {
      complaintProcedure: d.complaintProcedure,
      complaintProcedureHi: d.complaintProcedureHi,
    };
    await db.department.upsert({
      where: { entityId: departmentId },
      create: { entityId: departmentId, ...details },
      update: details,
    });

    for (const p of d.designations) {
      const seed = {
        slug: p.slug,
        name: p.title,
        nameHi: p.titleHi,
        location: d.location,
        channels: p.channels,
      };
      const entityId = await this.entity(
        db,
        'DESIGNATION',
        'PUBLISHED',
        seed,
        source,
      );
      const data = { departmentId, title: p.title, titleHi: p.titleHi };
      await db.designation.upsert({
        where: { entityId },
        create: { entityId, ...data },
        update: data,
      });
      const assignment = seedId('assignment', p.slug);
      await db.roleAssignment.upsert({
        where: { id: assignment },
        create: {
          id: assignment,
          designationId: entityId,
          officerName: p.officer,
          startsOn: this.now,
          sourceId: id.source(source),
        },
        update: { officerName: p.officer },
      });
    }
    for (const p of d.designations.filter((x) => x.reportsTo)) {
      await db.designation.update({
        where: { entityId: id.entity(p.slug) },
        data: { reportsToId: id.entity(p.reportsTo!) },
      });
    }

    for (const r of d.responsibilities) {
      const key = `${d.slug}:${r.category}:${r.jurisdiction}`;
      const place = { departmentId, locationId: id.location(r.jurisdiction) };
      const jurisdiction = await db.jurisdiction.upsert({
        where: { departmentId_locationId: place },
        create: place,
        update: {},
      });
      const responsibilityId = seedId('responsibility', key);
      const data = {
        departmentId,
        designationId: id.entity(r.designation),
        jurisdictionId: jurisdiction.id,
        categoryId: id.category('RESPONSIBILITY', r.category),
        title: r.title,
        titleHi: r.titleHi,
        procedure: r.procedure,
        procedureHi: r.procedureHi,
        status: 'PUBLISHED' as const,
        sourceId: id.source(source),
        sourceReference: source.name,
        lastVerifiedAt: this.now,
        nextReviewAt: new Date(this.now.getTime() + 180 * DAY_MS),
      };
      await db.responsibility.upsert({
        where: { id: responsibilityId },
        create: { id: responsibilityId, ...data },
        update: data,
      });
      await db.escalationStep.deleteMany({ where: { responsibilityId } });
      await db.escalationStep.createMany({
        data: r.escalation.map(([slug, afterDays], i) => ({
          responsibilityId,
          level: i + 1,
          designationId: id.entity(slug),
          afterDays,
        })),
      });
    }
  }

  private async business(
    db: Db,
    b: SampleSeed['businesses'][number],
    source: SourceSeed,
  ) {
    const entityId = await this.entity(
      db,
      'ORGANIZATION',
      'PUBLISHED',
      b,
      source,
    );
    const website = b.channels.find((c) => c.kind === 'WEBSITE')?.value;
    await db.organization.upsert({
      where: { entityId },
      create: { entityId, kind: b.kind, website },
      update: { kind: b.kind, website },
    });
    const branchId = seedId('branch', b.slug);
    const branch = {
      organizationId: entityId,
      locationId: id.location(b.location!),
      name: b.name,
      addressLine: b.address,
      isPrimary: true,
    };
    await db.organizationBranch.upsert({
      where: { id: branchId },
      create: { id: branchId, ...branch },
      update: branch,
    });
    await db.entityCategory.deleteMany({ where: { entityId } });
    await db.entityCategory.createMany({
      data: b.categories.map((slug, i) => ({
        entityId,
        categoryId: id.category('BUSINESS', slug),
        isPrimary: i === 0,
      })),
    });
    await db.service.deleteMany({ where: { entityId } });
    await db.service.createMany({
      data: b.services.map(([name, nameHi, priceMinPaise, priceMaxPaise]) => ({
        entityId,
        name,
        nameHi,
        priceMinPaise,
        priceMaxPaise,
      })),
    });
    await db.availability.deleteMany({ where: { entityId } });
    await db.availability.createMany({
      data: b.hours.map((h) => ({ entityId, ...h })),
    });
    if (b.verified) {
      const verificationId = seedId('verification', b.slug);
      const data = {
        entityId,
        type: 'BUSINESS' as const,
        scope: 'Sample check, not a real verification',
        method: 'sample',
        status: 'VERIFIED' as const,
        verifiedAt: this.now,
        expiresAt: new Date(this.now.getTime() + 365 * DAY_MS),
      };
      await db.verificationRecord.upsert({
        where: { id: verificationId },
        create: { id: verificationId, ...data },
        update: data,
      });
    }
  }
}
