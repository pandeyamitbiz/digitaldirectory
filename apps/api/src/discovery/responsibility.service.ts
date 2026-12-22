import { Injectable } from '@nestjs/common';
import { CursorService } from '../common/cursor.js';
import type { Locale } from '../common/locale.js';
import { notFound } from '../common/problem.js';
import { hasContactPattern, keywords, normalizeText } from '../common/text.js';
import { Prisma } from '../generated/prisma/client.js';
import type { LocationType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TaxonomyService } from '../search/taxonomy.service.js';
import { DirectoryService } from './directory.service.js';
import {
  categoryView,
  channelView,
  compact,
  designationInclude,
  designationView,
  freshness,
  guestVisible,
  locationRef,
  publicChannels,
  summaryInclude,
  summaryView,
} from './entity-view.js';

const include = {
  category: true,
  source: true,
  jurisdiction: { include: { location: true } },
  designation: { include: designationInclude },
  department: {
    include: {
      entity: {
        include: { ...summaryInclude, contactChannels: publicChannels },
      },
    },
  },
  escalationSteps: {
    orderBy: { level: 'asc' },
    include: { designation: { include: designationInclude } },
  },
} satisfies Prisma.ResponsibilityInclude;

type Row = Prisma.ResponsibilityGetPayload<{ include: typeof include }>;

/** A duty is public only while its department is. */
const visible = {
  status: 'PUBLISHED',
  department: { entity: guestVisible },
} satisfies Prisma.ResponsibilityWhereInput;

export interface ResponsibilityQuery {
  q?: string;
  categoryId?: string;
  locationId?: string;
  cursor?: string;
  limit: number;
}

@Injectable()
export class ResponsibilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly taxonomy: TaxonomyService,
    private readonly cursors: CursorService,
  ) {}

  /**
   * Finds who answers for a problem at a place. When the problem is known but
   * the place is missing or too wide, needsLocation names the levels to ask for.
   */
  async search(
    { cursor, limit, ...filters }: ResponsibilityQuery,
    locale: Locale,
  ) {
    const offset = this.cursors.decode(cursor, filters);
    const path = await this.directory.locationPath(filters.locationId);
    const problem = await this.problemCondition(filters.q, filters.categoryId);
    if (!problem) return { items: [], needsLocation: [] };

    const candidates = await this.prisma.$queryRaw<
      { id: string; path: string; type: LocationType }[]
    >`
      SELECT r.id, l.path, l.type
      FROM responsibilities r
      JOIN jurisdictions j ON j.id = r.jurisdiction_id
      JOIN locations l ON l.id = j.location_id
      WHERE r.status = 'PUBLISHED' AND ${problem}
      ORDER BY length(l.path) DESC, r.title, r.id`;

    // The most local office comes first, because candidates are sorted by depth.
    const covering = candidates.filter((c) =>
      path ? path.startsWith(c.path) : c.type === 'COUNTRY',
    );
    const narrower = candidates.filter((c) =>
      path ? c.path !== path && c.path.startsWith(path) : c.type !== 'COUNTRY',
    );
    const page = covering.slice(offset, offset + limit).map((c) => c.id);
    const rows = await this.prisma.responsibility.findMany({
      where: { AND: [visible, { id: { in: page } }] },
      include,
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    return compact({
      items: page.flatMap((id) =>
        byId.has(id) ? [view(byId.get(id)!, locale)] : [],
      ),
      needsLocation: covering.length
        ? []
        : [...new Set(narrower.map((c) => c.type))],
      nextCursor:
        covering.length > offset + limit
          ? this.cursors.encode(offset + limit, filters)
          : undefined,
    });
  }

  async byId(id: string, locale: Locale) {
    const row = await this.prisma.responsibility.findFirst({
      where: { AND: [visible, { id }] },
      include,
    });
    if (!row) throw notFound();
    return view(row, locale);
  }

  private async problemCondition(
    q: string | undefined,
    categoryId: string | undefined,
  ): Promise<Prisma.Sql | null> {
    if (categoryId) {
      return Prisma.sql`r.category_id = ANY(${await this.taxonomy.withDescendants([categoryId])}::uuid[])`;
    }
    const normalized = normalizeText(q ?? '');
    if (!normalized || hasContactPattern(q ?? '')) return null;
    const matches = await this.taxonomy.match(
      normalized.split(' '),
      'RESPONSIBILITY',
    );
    if (matches.length) {
      const ids = await this.taxonomy.withDescendants(
        matches.map((m) => m.categoryId),
      );
      return Prisma.sql`r.category_id = ANY(${ids}::uuid[])`;
    }
    return Prisma.sql`word_similarity(${keywords(normalized).join(' ')}, lower(concat_ws(' ', r.title, r.title_hi))) > 0.5`;
  }
}

function view(row: Row, locale: Locale) {
  const designation =
    row.designation?.entity.status === 'PUBLISHED'
      ? designationView(row.designation)
      : undefined;
  return compact({
    id: row.id,
    title: row.title,
    titleHi: row.titleHi,
    category: categoryView(row.category),
    department: summaryView(row.department.entity, locale),
    designation,
    jurisdiction: locationRef(row.jurisdiction.location),
    procedure: row.procedure,
    procedureHi: row.procedureHi,
    complaintUrl: row.complaintUrl,
    escalation: row.escalationSteps
      .filter((s) => s.designation.entity.status === 'PUBLISHED')
      .map((s) =>
        compact({
          level: s.level,
          designation: designationView(s.designation),
          afterDays: s.afterDays,
          note: s.note,
        }),
      ),
    // The responsible post first, then the department's own channels.
    publicChannels: [
      ...(designation?.publicChannels ?? []),
      ...row.department.entity.contactChannels.map(channelView),
    ],
    freshness: freshness(row),
  });
}
