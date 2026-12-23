import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type {
  CategoryKind,
  EntityType,
  LocationType,
} from '../generated/prisma/enums.js';
import { CursorService } from '../common/cursor.js';
import type { Locale } from '../common/locale.js';
import { ENQUIRY_PURPOSES } from '../business/access.js';
import { normalizeText } from '../common/text.js';
import { notFound } from '../common/problem.js';
import type { UserContext } from '../account/user-context.js';
import { PeopleViewService } from '../people/people.service.js';
import { skillView } from '../people/profile-view.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  categoryView,
  channelView,
  compact,
  designationInclude,
  designationView,
  guestVisible,
  hoursView,
  indiaDate,
  locationRef,
  publicChannels,
  someoneAnswers,
  summaryInclude,
  summaryView,
} from './entity-view.js';

const MAX_LOCATIONS = 500;
const MAX_SKILLS = 100;
const PUBLIC_PAGES = 1000;

type CategoryNode = ReturnType<typeof categoryView> & {
  children?: CategoryNode[];
};

@Injectable()
export class DirectoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
    private readonly people: PeopleViewService,
  ) {}

  /** Every address the website may offer to search engines. People are never among them. */
  async publicPages(cursor?: string) {
    const offset = this.cursors.decode(cursor, 'public-pages');
    // One list of both kinds, so a page can end inside either of them.
    const rows = await this.prisma.$queryRaw<
      { kind: 'LISTING' | 'RESPONSIBILITY'; id: string; type: EntityType }[]
    >`
      SELECT kind, id, type FROM (
        SELECT 'LISTING' AS kind, e.id, e.type FROM directory_entities e
        LEFT JOIN emergency_listings m ON m.entity_id = e.id
        WHERE e.status = 'PUBLISHED' AND e.type <> 'PROFILE'
          AND (m.entity_id IS NULL OR m.approved_at IS NOT NULL)
        UNION ALL
        SELECT 'RESPONSIBILITY', r.id, 'DEPARTMENT' FROM responsibilities r
        JOIN directory_entities e ON e.id = r.department_id
        WHERE r.status = 'PUBLISHED' AND e.status = 'PUBLISHED'
      ) pages
      ORDER BY kind, id LIMIT ${PUBLIC_PAGES + 1} OFFSET ${offset}`;
    return compact({
      items: rows.slice(0, PUBLIC_PAGES),
      nextCursor:
        rows.length > PUBLIC_PAGES
          ? this.cursors.encode(offset + PUBLIC_PAGES, 'public-pages')
          : undefined,
    });
  }

  /** Open or closed for each listing we hold hours for. */
  async openStates(
    ids: string[],
    at = new Date(),
  ): Promise<Map<string, boolean | null>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.$queryRaw<
      { id: string; open: boolean | null }[]
    >`
      SELECT id, entity_is_open(id, ${at}) AS open FROM directory_entities WHERE id = ANY(${ids}::uuid[])`;
    return new Map(rows.map((r) => [r.id, r.open]));
  }

  /** Summaries in the order of the given ids. Ids that are not visible are skipped. */
  async summaries(ids: string[], locale: Locale, viewer?: UserContext) {
    const [rows, people, open] = await Promise.all([
      this.prisma.directoryEntity.findMany({
        where: { AND: [guestVisible, { id: { in: ids } }] },
        include: summaryInclude,
      }),
      viewer ? this.people.summaries(viewer, ids) : [],
      this.openStates(ids),
    ]);
    const byId = new Map(rows.map((r) => [r.id, r]));
    const peopleById = new Map(people);
    return ids.flatMap((id) => {
      const person = peopleById.get(id);
      if (person) return [person(open.get(id))];
      const row = byId.get(id);
      return row ? [summaryView(row, locale, open.get(id))] : [];
    });
  }

  async entity(id: string, locale: Locale, viewer?: UserContext) {
    const person =
      viewer &&
      (await this.people.detail(viewer, id, async () =>
        (await this.openStates([id])).get(id),
      ));
    if (person) return person;
    const row = await this.prisma.directoryEntity.findFirst({
      where: { AND: [guestVisible, { id }] },
      include: {
        ...summaryInclude,
        contactChannels: publicChannels,
        services: { where: { isActive: true }, orderBy: { name: 'asc' } },
        availabilities: {
          orderBy: [
            { specialDate: 'asc' },
            { dayOfWeek: 'asc' },
            { opensMinute: 'asc' },
          ],
        },
        organization: {
          include: {
            ...someoneAnswers,
            organizationBranches: {
              orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
            },
          },
        },
        department: {
          include: {
            designations: {
              where: { entity: { status: 'PUBLISHED' } },
              include: designationInclude,
              orderBy: { title: 'asc' },
            },
          },
        },
        designation: { include: { ...designationInclude, department: true } },
      },
    });
    if (!row) throw notFound();
    if (row.type === 'ORGANIZATION') await this.countView(id);
    const open = await this.openStates([id]);
    const { category: _category, ...summary } = summaryView(
      row,
      locale,
      open.get(id),
    );

    const department = row.department ?? row.designation?.department;
    const designations =
      row.department?.designations ??
      (row.designation ? [row.designation] : []);
    return compact({
      ...summary,
      acceptedPurposes: summary.canRequestContact
        ? ENQUIRY_PURPOSES
        : undefined,
      categories: row.entityCategories.map((c) => categoryView(c.category)),
      publicChannels: row.contactChannels.map(channelView),
      services: row.services.map((s) =>
        compact({
          id: s.id,
          name: s.name,
          nameHi: s.nameHi,
          description: s.description,
          categoryId: s.categoryId,
          mode: s.mode,
          priceMinPaise: s.priceMinPaise,
          priceMaxPaise: s.priceMaxPaise,
          priceUnit: s.priceUnit,
        }),
      ),
      hours: row.availabilities.map(hoursView),
      organization: row.organization
        ? compact({
            kind: row.organization.kind,
            website: row.organization.website,
            isAppointmentOnly: row.organization.isAppointmentOnly,
            isClaimed: row.organization.claimState === 'CLAIMED',
            branches: row.organization.organizationBranches.map((b) =>
              compact({
                id: b.id,
                name: b.name,
                locationId: b.locationId,
                addressLine: b.addressLine,
                latitude: b.latitude?.toNumber(),
                longitude: b.longitude?.toNumber(),
                isPrimary: b.isPrimary,
              }),
            ),
          })
        : undefined,
      department: department
        ? compact({
            abbreviation: department.abbreviation,
            officeAddress: department.officeAddress,
            complaintProcedure: department.complaintProcedure,
            complaintProcedureHi: department.complaintProcedureHi,
            designations: designations.map(designationView),
          })
        : undefined,
    });
  }

  /** For the owner's statistics. Keeps a number for each day and nothing about the reader. */
  private async countView(id: string) {
    const key = { entityId: id, day: new Date(indiaDate(new Date())!) };
    await this.prisma.listingView.upsert({
      where: { entityId_day: key },
      create: { ...key, views: 1 },
      update: { views: { increment: 1 } },
    });
  }

  async categories(kind?: CategoryKind): Promise<CategoryNode[]> {
    const rows = await this.prisma.category.findMany({
      where: { isActive: true, kind },
      orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });
    const nodes = new Map<string, CategoryNode>(
      rows.map((r) => [r.id, categoryView(r)]),
    );
    const roots: CategoryNode[] = [];
    for (const row of rows) {
      const node = nodes.get(row.id)!;
      if (!row.parentId) roots.push(node);
      // A child of an inactive parent is hidden with it.
      else if (nodes.has(row.parentId))
        (nodes.get(row.parentId)!.children ??= []).push(node);
    }
    return roots;
  }

  /** Skills whose name or everyday word starts a word with this text. */
  async skills(q: string | undefined) {
    const text = normalizeText(q ?? '');
    const starts = [{ startsWith: text }, { contains: ` ${text}` }];
    const rows = await this.prisma.skill.findMany({
      where: {
        isActive: true,
        ...(text
          ? {
              termAliases: {
                some: { OR: starts.map((s) => ({ normalizedTerm: s })) },
              },
            }
          : {}),
      },
      orderBy: { name: 'asc' },
      take: MAX_SKILLS,
    });
    return rows.map(skillView);
  }

  /** Without any filter: the districts where the directory is live. */
  async locations(filter: {
    parentId?: string;
    type?: LocationType;
    q?: string;
  }) {
    const { parentId, type, q } = filter;
    const pattern = q
      ? { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const }
      : undefined;
    const where: Prisma.LocationWhereInput =
      !parentId && !type && !q
        ? { type: 'DISTRICT', isEnabled: true }
        : {
            parentId,
            type,
            ...(pattern
              ? { OR: [{ name: pattern }, { nameHi: pattern }] }
              : {}),
          };
    const rows = await this.prisma.location.findMany({
      where,
      include: { _count: { select: { locations: true } } },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
      take: MAX_LOCATIONS,
    });
    const ancestorIds = [...new Set(rows.flatMap((r) => ancestorsOf(r)))];
    const ancestors = new Map(
      (
        await this.prisma.location.findMany({
          where: { id: { in: ancestorIds } },
        })
      ).map((a) => [a.id, a]),
    );
    return rows.map((r) =>
      compact({
        ...locationRef(r),
        parentId: r.parentId,
        ancestors: ancestorsOf(r).flatMap((id) => {
          const a = ancestors.get(id);
          return a ? [locationRef(a)] : [];
        }),
        isEnabled: r.isEnabled,
        hasChildren: r._count.locations > 0,
      }),
    );
  }

  async locationPath(id: string | undefined): Promise<string | undefined> {
    if (!id) return undefined;
    const location = await this.prisma.location.findUnique({
      where: { id },
      select: { path: true },
    });
    if (!location) throw notFound();
    return location.path;
  }
}

/** Ids above a location, country first. A path looks like /country/state/district/. */
function ancestorsOf(location: { id: string; path: string }): string[] {
  return location.path.split('/').filter((id) => id && id !== location.id);
}
