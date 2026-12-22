import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { normalizeText } from '../common/text.js';
import { uuid } from '../common/validation.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { CategoryKind, LocationType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import type { AdminContext } from './admin-context.js';
import { badField, escapeLike } from './admin-listing.service.js';
import { audit } from './audit.js';
import { type Paging, pageOf } from './paging.js';

type Db = Prisma.TransactionClient;

const name = z.string().trim().min(1).max(200);
const slug = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use small letters, digits and -')
  .max(80);
const aliases = z
  .array(
    z.strictObject({
      term: z.string().trim().min(1).max(100),
      locale: z.enum(['en', 'hi']),
    }),
  )
  .max(100);

export const locationInput = z.strictObject({
  parentId: uuid.optional(),
  type: z.enum(LocationType),
  name,
  nameHi: name.optional(),
  lgdCode: z
    .string()
    .trim()
    .regex(/^\d{1,10}$/, 'Use digits only')
    .optional(),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Use 6 digits')
    .optional(),
  isEnabled: z.boolean().default(false),
});
export const categoryInput = z.strictObject({
  parentId: uuid.optional(),
  kind: z.enum(CategoryKind),
  slug,
  name,
  nameHi: name.optional(),
  icon: z.string().trim().max(60).optional(),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  isActive: z.boolean().default(true),
  aliases: aliases.default([]),
});
export const skillInput = z.strictObject({
  categoryId: uuid.optional(),
  slug,
  name,
  nameHi: name.optional(),
  isActive: z.boolean().default(true),
  aliases: aliases.default([]),
});

type LocationInput = z.infer<typeof locationInput>;
type CategoryInput = z.infer<typeof categoryInput>;
type SkillInput = z.infer<typeof skillInput>;

/** From the largest area to the smallest. A place lies inside a larger kind of place. */
const LEVEL: Record<LocationType, number> = {
  COUNTRY: 0,
  STATE: 1,
  DISTRICT: 2,
  SUBDISTRICT: 3,
  CITY: 4,
  GRAM_PANCHAYAT: 4,
  WARD: 5,
  VILLAGE: 5,
  LOCALITY: 6,
};

const locationInclude = {
  parent: true,
  _count: {
    select: {
      locations: true,
      directoryEntities: true,
      jurisdictions: true,
      organizationBranches: true,
      profileServiceAreas: true,
      users: true,
      communities: true,
      adminUserRoles: true,
      dataImports: true,
    },
  },
} satisfies Prisma.LocationInclude;
const categoryInclude = {
  termAliases: { orderBy: { term: 'asc' } },
  _count: {
    select: {
      categories: true,
      entityCategories: true,
      services: true,
      responsibilities: true,
      emergencyListings: true,
      skills: true,
    },
  },
} satisfies Prisma.CategoryInclude;
const skillInclude = {
  category: true,
  termAliases: { orderBy: { term: 'asc' } },
  _count: { select: { profileSkills: true } },
} satisfies Prisma.SkillInclude;

type LocationRow = Prisma.LocationGetPayload<{
  include: typeof locationInclude;
}>;
type CategoryRow = Prisma.CategoryGetPayload<{
  include: typeof categoryInclude;
}>;
type SkillRow = Prisma.SkillGetPayload<{ include: typeof skillInclude }>;

const inUse = (what: string) =>
  new Problem(
    409,
    'IN_USE',
    `Other records use this ${what}. Switch it off instead`,
  );
const duplicate = (what: string) => new Problem(409, 'DUPLICATE', what);
const sum = (counts: Record<string, number>) =>
  Object.values(counts).reduce((a, b) => a + b, 0);

/** Places, categories and skills: the lists every listing points to. */
@Injectable()
export class AdminTaxonomyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
  ) {}

  // ---------- Places ----------

  locations(
    filter: {
      q?: string;
      type?: LocationType;
      parentId?: string;
      isEnabled?: boolean;
    },
    paging: Paging,
  ) {
    const { q, ...where } = filter;
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.location.findMany({
          where: { ...where, ...nameFilter(q) },
          include: locationInclude,
          orderBy: [{ type: 'asc' }, { name: 'asc' }, { id: 'asc' }],
          ...window,
        }),
      locationView,
    );
  }

  async location(id: string) {
    return locationView(await this.locationRow(this.prisma, id));
  }

  createLocation(admin: AdminContext, input: LocationInput) {
    return this.prisma.$transaction(async (db) => {
      const parent = await this.parentPlace(db, input);
      await this.checkLgdCode(db, input);
      const { id } = await db.location.create({
        data: { ...locationData(input), path: '' },
      });
      await db.location.update({
        where: { id },
        data: { path: `${parent?.path ?? '/'}${id}/` },
      });
      await audit(db, admin, 'location.created', {
        objectType: 'location',
        objectId: id,
      });
      return locationView(await this.locationRow(db, id));
    });
  }

  updateLocation(admin: AdminContext, id: string, input: LocationInput) {
    return this.prisma.$transaction(
      async (db) => {
        // One move at a time, or two moves could put a place inside itself.
        await db.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('locations.path'))::text`;
        const before = await this.locationRow(db, id);
        const parent = await this.parentPlace(db, input);
        if (parent?.path.startsWith(before.path))
          throw badField('parentId', 'A place cannot lie inside itself');
        const inner = await db.location.findMany({
          where: { parentId: id },
          distinct: ['type'],
          select: { type: true },
        });
        if (inner.some((l) => LEVEL[l.type] <= LEVEL[input.type]))
          throw badField('type', 'Larger places lie inside this one');
        await this.checkLgdCode(db, input, id);
        await db.location.update({ where: { id }, data: locationData(input) });
        const path = `${parent?.path ?? '/'}${id}/`;
        if (path !== before.path) {
          // Everything below moves along, in the search copy too.
          const from = before.path.length + 1;
          const below = `${before.path}%`;
          await db.$executeRaw`UPDATE locations SET path = ${path} || substr(path, ${from}::int) WHERE path LIKE ${below}`;
          await db.$executeRaw`UPDATE search_documents SET location_path = ${path} || substr(location_path, ${from}::int) WHERE location_path LIKE ${below}`;
        }
        await audit(db, admin, 'location.updated', {
          objectType: 'location',
          objectId: id,
          metadata: {
            before: compact({
              name: before.name,
              type: before.type,
              parentId: before.parentId,
              isEnabled: before.isEnabled,
            }),
          },
        });
        return locationView(await this.locationRow(db, id));
      },
      { timeout: 60_000 },
    );
  }

  deleteLocation(admin: AdminContext, id: string) {
    return this.prisma.$transaction(async (db) => {
      const row = await this.locationRow(db, id);
      if (sum(row._count)) throw inUse('place');
      await db.location.delete({ where: { id } });
      await audit(db, admin, 'location.deleted', {
        objectType: 'location',
        objectId: id,
        metadata: { name: row.name },
      });
    });
  }

  private async locationRow(db: Db, id: string) {
    const row = await db.location.findUnique({
      where: { id },
      include: locationInclude,
    });
    if (!row) throw notFound();
    return row;
  }

  private async parentPlace(db: Db, input: LocationInput) {
    if (!input.parentId) {
      if (input.type !== 'COUNTRY')
        throw badField('parentId', 'Choose the place it lies in');
      return null;
    }
    const parent = await db.location.findUnique({
      where: { id: input.parentId },
    });
    if (!parent) throw badField('parentId', 'Unknown place');
    if (LEVEL[parent.type] >= LEVEL[input.type])
      throw badField('parentId', 'Choose a larger kind of place');
    return parent;
  }

  private async checkLgdCode(db: Db, input: LocationInput, id?: string) {
    if (!input.lgdCode) return;
    const other = await db.location.findFirst({
      where: { type: input.type, lgdCode: input.lgdCode, id: { not: id } },
    });
    if (other) throw duplicate(`${other.name} has this LGD code`);
  }

  // ---------- Categories ----------

  async categories(kind?: CategoryKind) {
    const rows = await this.prisma.category.findMany({
      where: { kind },
      include: categoryInclude,
      orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });
    return { items: rows.map(categoryView) };
  }

  createCategory(admin: AdminContext, input: CategoryInput) {
    return this.prisma.$transaction(async (db) => {
      const { aliases, ...data } = input;
      await this.checkCategory(db, input);
      const { id } = await db.category.create({ data });
      await this.saveAliases(db, { categoryId: id }, input);
      await audit(db, admin, 'category.created', {
        objectType: 'category',
        objectId: id,
        metadata: { aliases: aliases.length },
      });
      return categoryView(await this.categoryRow(db, id));
    });
  }

  updateCategory(admin: AdminContext, id: string, input: CategoryInput) {
    return this.prisma.$transaction(
      async (db) => {
        const before = await this.categoryRow(db, id);
        if (before.kind !== input.kind)
          throw badField('kind', 'The kind of a category cannot change');
        await this.checkCategory(db, input, id);
        await db.category.update({
          where: { id },
          data: {
            parentId: input.parentId ?? null,
            slug: input.slug,
            name: input.name,
            nameHi: input.nameHi ?? null,
            icon: input.icon ?? null,
            sortOrder: input.sortOrder,
            isActive: input.isActive,
          },
        });
        await this.saveAliases(db, { categoryId: id }, input);
        // Search keeps the names of categories, so its listings are indexed again.
        if (before.name !== input.name || before.nameHi !== input.nameHi) {
          const listings = await db.directoryEntity.findMany({
            where: {
              status: 'PUBLISHED',
              OR: [
                { entityCategories: { some: { categoryId: id } } },
                { emergencyListing: { categoryId: id } },
                {
                  department: {
                    responsibilities: { some: { categoryId: id } },
                  },
                },
              ],
            },
            select: { id: true },
          });
          for (const l of listings) await enqueueEntityChanged(db, l.id);
        }
        await audit(db, admin, 'category.updated', {
          objectType: 'category',
          objectId: id,
          metadata: {
            before: compact({
              slug: before.slug,
              name: before.name,
              nameHi: before.nameHi,
              isActive: before.isActive,
            }),
          },
        });
        return categoryView(await this.categoryRow(db, id));
      },
      { timeout: 60_000 },
    );
  }

  deleteCategory(admin: AdminContext, id: string) {
    return this.prisma.$transaction(async (db) => {
      const row = await this.categoryRow(db, id);
      if (sum(row._count)) throw inUse('category');
      await db.category.delete({ where: { id } });
      await audit(db, admin, 'category.deleted', {
        objectType: 'category',
        objectId: id,
        metadata: { kind: row.kind, slug: row.slug },
      });
    });
  }

  private async categoryRow(db: Db, id: string) {
    const row = await db.category.findUnique({
      where: { id },
      include: categoryInclude,
    });
    if (!row) throw notFound();
    return row;
  }

  private async checkCategory(db: Db, input: CategoryInput, id?: string) {
    const same = await db.category.findFirst({
      where: { kind: input.kind, slug: input.slug, id: { not: id } },
    });
    if (same) throw duplicate(`${same.name} has this short name`);
    // Walks up to the top, so a category can never end up below itself.
    for (let next = input.parentId; next;) {
      const parent = await db.category.findUnique({ where: { id: next } });
      if (parent?.kind !== input.kind)
        throw badField('parentId', 'Choose a category of the same kind');
      if (parent.id === id)
        throw badField('parentId', 'A category cannot lie inside itself');
      next = parent.parentId ?? undefined;
    }
  }

  // ---------- Skills ----------

  skills(
    filter: { q?: string; categoryId?: string; isActive?: boolean },
    paging: Paging,
  ) {
    const { q, ...where } = filter;
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.skill.findMany({
          where: { ...where, ...nameFilter(q) },
          include: skillInclude,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          ...window,
        }),
      skillView,
    );
  }

  async skill(id: string) {
    return skillView(await this.skillRow(this.prisma, id));
  }

  createSkill(admin: AdminContext, input: SkillInput) {
    return this.prisma.$transaction(async (db) => {
      const { aliases, ...data } = input;
      await this.checkSkill(db, input);
      const { id } = await db.skill.create({ data });
      await this.saveAliases(db, { skillId: id }, input);
      await audit(db, admin, 'skill.created', {
        objectType: 'skill',
        objectId: id,
        metadata: { aliases: aliases.length },
      });
      return skillView(await this.skillRow(db, id));
    });
  }

  updateSkill(admin: AdminContext, id: string, input: SkillInput) {
    return this.prisma.$transaction(async (db) => {
      const before = await this.skillRow(db, id);
      await this.checkSkill(db, input, id);
      await db.skill.update({
        where: { id },
        data: {
          categoryId: input.categoryId ?? null,
          slug: input.slug,
          name: input.name,
          nameHi: input.nameHi ?? null,
          isActive: input.isActive,
        },
      });
      await this.saveAliases(db, { skillId: id }, input);
      await audit(db, admin, 'skill.updated', {
        objectType: 'skill',
        objectId: id,
        metadata: { before: { name: before.name, isActive: before.isActive } },
      });
      return skillView(await this.skillRow(db, id));
    });
  }

  /** Joins a duplicate into another skill. Its names stay searchable there. */
  mergeSkill(admin: AdminContext, id: string, intoId: string) {
    return this.prisma.$transaction(async (db) => {
      const from = await this.skillRow(db, id);
      if (id === intoId) throw badField('intoId', 'Choose another skill');
      const into = await db.skill.findUnique({ where: { id: intoId } });
      if (!into) throw badField('intoId', 'Unknown skill');
      await db.$executeRaw`
        INSERT INTO profile_skills (profile_id, skill_id, years_experience)
        SELECT profile_id, ${intoId}::uuid, years_experience FROM profile_skills WHERE skill_id = ${id}::uuid
        ON CONFLICT DO NOTHING`;
      await db.profileSkill.deleteMany({ where: { skillId: id } });
      const kept = await db.termAlias.findMany({ where: { skillId: intoId } });
      const terms = new Set(kept.map((a) => a.normalizedTerm));
      const moving = from.termAliases.filter(
        (a) => !terms.has(a.normalizedTerm),
      );
      await db.termAlias.updateMany({
        where: { id: { in: moving.map((a) => a.id) } },
        data: { skillId: intoId },
      });
      await db.skill.delete({ where: { id } });
      await audit(db, admin, 'skill.merged', {
        objectType: 'skill',
        objectId: intoId,
        metadata: { from: { id, slug: from.slug, name: from.name } },
      });
      return skillView(await this.skillRow(db, intoId));
    });
  }

  deleteSkill(admin: AdminContext, id: string) {
    return this.prisma.$transaction(async (db) => {
      const row = await this.skillRow(db, id);
      if (sum(row._count)) throw inUse('skill');
      await db.skill.delete({ where: { id } });
      await audit(db, admin, 'skill.deleted', {
        objectType: 'skill',
        objectId: id,
        metadata: { slug: row.slug },
      });
    });
  }

  private async skillRow(db: Db, id: string) {
    const row = await db.skill.findUnique({
      where: { id },
      include: skillInclude,
    });
    if (!row) throw notFound();
    return row;
  }

  private async checkSkill(db: Db, input: SkillInput, id?: string) {
    const same = await db.skill.findFirst({
      where: { slug: input.slug, id: { not: id } },
    });
    if (same) throw duplicate(`${same.name} has this short name`);
    if (
      input.categoryId &&
      !(await db.category.findUnique({ where: { id: input.categoryId } }))
    )
      throw badField('categoryId', 'Unknown category');
  }

  /** The names themselves are search words too. */
  private async saveAliases(
    db: Db,
    target: { categoryId: string } | { skillId: string },
    input: Pick<CategoryInput, 'name' | 'nameHi' | 'aliases'>,
  ) {
    await db.termAlias.deleteMany({ where: target });
    const terms = new Map(
      [
        { term: input.name, locale: 'en' },
        ...(input.nameHi ? [{ term: input.nameHi, locale: 'hi' }] : []),
        ...input.aliases,
      ].map((a) => [normalizeText(a.term), a]),
    );
    terms.delete('');
    await db.termAlias.createMany({
      data: [...terms].map(([normalizedTerm, a]) => ({
        ...a,
        ...target,
        normalizedTerm,
      })),
    });
  }
}

const nameFilter = (q: string | undefined) =>
  q
    ? {
        OR: [
          { name: { contains: escapeLike(q), mode: 'insensitive' as const } },
          { nameHi: { contains: escapeLike(q) } },
        ],
      }
    : {};

const locationData = (input: LocationInput) => ({
  parentId: input.parentId ?? null,
  type: input.type,
  name: input.name,
  nameHi: input.nameHi ?? null,
  lgdCode: input.lgdCode ?? null,
  pincode: input.pincode ?? null,
  isEnabled: input.isEnabled,
});

const locationView = (l: LocationRow) =>
  compact({
    id: l.id,
    type: l.type,
    name: l.name,
    nameHi: l.nameHi,
    parentId: l.parentId,
    parentName: l.parent?.name,
    lgdCode: l.lgdCode,
    pincode: l.pincode,
    isEnabled: l.isEnabled,
    children: l._count.locations,
    uses: sum(l._count) - l._count.locations,
  });

/** Aliases that only repeat the name are added again on saving, so they are not shown. */
const aliasViews = (row: {
  name: string;
  nameHi: string | null;
  termAliases: { term: string; locale: string; normalizedTerm: string }[];
}) => {
  const own = [row.name, row.nameHi ?? ''].map(normalizeText);
  return row.termAliases
    .filter((a) => !own.includes(a.normalizedTerm))
    .map((a) => ({ term: a.term, locale: a.locale }));
};

const categoryView = (c: CategoryRow) =>
  compact({
    id: c.id,
    kind: c.kind,
    slug: c.slug,
    name: c.name,
    nameHi: c.nameHi,
    icon: c.icon,
    parentId: c.parentId,
    sortOrder: c.sortOrder,
    isActive: c.isActive,
    aliases: aliasViews(c),
    children: c._count.categories,
    uses: sum(c._count) - c._count.categories,
  });

const skillView = (s: SkillRow) =>
  compact({
    id: s.id,
    slug: s.slug,
    name: s.name,
    nameHi: s.nameHi,
    categoryId: s.categoryId,
    categoryName: s.category?.name,
    isActive: s.isActive,
    aliases: aliasViews(s),
    uses: s._count.profileSkills,
  });
