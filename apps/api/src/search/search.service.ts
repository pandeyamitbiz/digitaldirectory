import { Injectable } from '@nestjs/common';
import { CursorService } from '../common/cursor.js';
import type { Locale } from '../common/locale.js';
import { notFound } from '../common/problem.js';
import {
  hasContactPattern,
  keywords,
  normalizeText,
  sanitizeQuery,
} from '../common/text.js';
import { DirectoryService } from '../discovery/directory.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { EntityType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TaxonomyService } from './taxonomy.service.js';

export interface SearchQuery {
  q?: string;
  types?: EntityType[];
  categoryId?: string;
  locationId?: string;
  verifiedOnly?: boolean;
  openNow?: boolean;
  cursor?: string;
  limit: number;
}

const FEEDBACK_WINDOW_MS = 60 * 60 * 1000;

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly taxonomy: TaxonomyService,
    private readonly cursors: CursorService,
  ) {}

  async search(query: SearchQuery, locale: Locale) {
    const { cursor, limit, ...filters } = query;
    const offset = this.cursors.decode(cursor, filters);
    const q = query.q ?? '';

    if (hasContactPattern(q)) {
      return {
        searchId: await this.log(q, locale, query.locationId, 0),
        interpretedAs: [],
        restrictedReason: 'CONTACT_PATTERN',
        items: [],
      };
    }

    const normalized = normalizeText(q);
    const words = normalized.split(' ').filter(Boolean);
    const matches = await this.taxonomy.match(words);
    const matchedCategories = await this.taxonomy.withDescendants(
      matches.map((m) => m.categoryId),
    );
    const where = await this.filters(filters);

    const strict = normalized
      ? textCondition(normalized, matchedCategories, 'all')
      : Prisma.sql`true`;
    // Text with no letters or digits cannot match anything.
    const nothingToFind = q !== '' && !normalized;
    let condition = nothingToFind ? Prisma.sql`false` : strict;
    if (normalized && !(await this.any(where, strict)))
      condition = textCondition(normalized, matchedCategories, 'some');

    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT d.entity_id AS id
      FROM search_documents d
      WHERE ${where} AND ${condition}
      ORDER BY ${score(normalized, matchedCategories)} DESC, d.is_verified DESC, d.title, d.entity_id
      LIMIT ${limit + 1} OFFSET ${offset}`;

    const items = await this.directory.summaries(
      rows.slice(0, limit).map((r) => r.id),
      locale,
    );
    const corrected = matches.find((m) => m.edits > 0);
    const interpretedAs = await Promise.all(
      matches.map((m) => this.taxonomy.name(m.categoryId, locale)),
    );
    return {
      searchId: await this.log(
        q,
        locale,
        query.locationId,
        offset + items.length,
      ),
      interpretedAs: [...new Set(interpretedAs.filter((n) => n !== undefined))],
      ...(corrected ? { didYouMean: corrected.term } : {}),
      items,
      ...(rows.length > limit
        ? { nextCursor: this.cursors.encode(offset + limit, filters) }
        : {}),
    };
  }

  async feedback(
    searchId: string,
    feedback: { clickedPosition?: number; helpful?: boolean },
  ) {
    const { count } = await this.prisma.searchQueryLog.updateMany({
      where: {
        id: searchId,
        createdAt: { gte: new Date(Date.now() - FEEDBACK_WINDOW_MS) },
      },
      data: {
        clickedPosition: feedback.clickedPosition,
        markedHelpful: feedback.helpful,
      },
    });
    if (!count) throw notFound();
  }

  private async any(
    where: Prisma.Sql,
    condition: Prisma.Sql,
  ): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<{ found: boolean }[]>`
      SELECT EXISTS (SELECT 1 FROM search_documents d WHERE ${where} AND ${condition}) AS found`;
    return rows[0]?.found ?? false;
  }

  /** The permission check comes first: guests never read a row about a person. */
  private async filters(
    query: Omit<SearchQuery, 'cursor' | 'limit'>,
  ): Promise<Prisma.Sql> {
    const parts = [
      Prisma.sql`d.is_guest_visible AND d.entity_type <> 'PROFILE'`,
    ];
    if (query.types)
      parts.push(
        Prisma.sql`d.entity_type = ANY(${query.types}::entity_type[])`,
      );
    if (query.categoryId) {
      parts.push(
        Prisma.sql`d.category_ids && ${await this.taxonomy.withDescendants([query.categoryId])}::uuid[]`,
      );
    }
    const path = await this.directory.locationPath(query.locationId);
    // Inside the chosen place, or covering it. A listing for another district is neither.
    if (path)
      parts.push(
        Prisma.sql`(d.location_path LIKE ${`${path}%`} OR ${path} LIKE d.location_path || '%')`,
      );
    if (query.verifiedOnly) parts.push(Prisma.sql`d.is_verified`);
    if (query.openNow)
      parts.push(Prisma.sql`entity_is_open(d.entity_id, now())`);
    return Prisma.join(parts, ' AND ');
  }

  /** Keeps no user id. Numbers and email addresses are removed before the text is stored. */
  private async log(
    q: string,
    locale: Locale,
    locationId: string | undefined,
    resultCount: number,
  ): Promise<string> {
    const { id } = await this.prisma.searchQueryLog.create({
      data: {
        sanitizedQuery: sanitizeQuery(q),
        locale,
        locationId,
        resultCount,
      },
      select: { id: true },
    });
    return id;
  }
}

/** Words hold only letters, marks and digits after normalizing, so quoting them is safe. */
function tsQuery(normalized: string, mode: 'all' | 'some'): string {
  return keywords(normalized)
    .map((w) => `'${w}'${w.length >= 3 ? ':*' : ''}`)
    .join(mode === 'all' ? ' & ' : ' | ');
}

function textCondition(
  normalized: string,
  categoryIds: string[],
  mode: 'all' | 'some',
): Prisma.Sql {
  return Prisma.sql`(
    d.category_ids && ${categoryIds}::uuid[]
    OR d.tsv @@ to_tsquery('simple', ${tsQuery(normalized, mode)})
    OR word_similarity(${keywords(normalized).join(' ')}, lower(concat_ws(' ', d.title, d.title_hi))) > 0.6)`;
}

function score(normalized: string, categoryIds: string[]): Prisma.Sql {
  if (!normalized) return Prisma.sql`0::float`;
  return Prisma.sql`(
    CASE WHEN d.category_ids && ${categoryIds}::uuid[] THEN 1 ELSE 0 END
    + 2 * ts_rank(d.tsv, to_tsquery('simple', ${tsQuery(normalized, 'some')}))
    + word_similarity(${keywords(normalized).join(' ')}, lower(concat_ws(' ', d.title, d.title_hi))))`;
}
