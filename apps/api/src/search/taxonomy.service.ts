import { Injectable } from '@nestjs/common';
import type { CategoryKind } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type Alias, matchTerms, type TermMatch } from './term-matcher.js';

const CACHE_MS = 60_000;

interface Taxonomy {
  aliases: (Alias & { kind: CategoryKind })[];
  categories: Map<
    string,
    { name: string; nameHi: string | null; parentId: string | null }
  >;
}

/** Categories and their everyday names, kept in memory for a minute. */
@Injectable()
export class TaxonomyService {
  private cache?: Promise<Taxonomy>;
  private cachedAt = 0;

  constructor(private readonly prisma: PrismaService) {}

  async match(words: string[], kind?: CategoryKind): Promise<TermMatch[]> {
    const { aliases } = await this.load();
    return matchTerms(
      words,
      kind ? aliases.filter((a) => a.kind === kind) : aliases,
    );
  }

  async name(id: string, locale: 'en' | 'hi'): Promise<string | undefined> {
    const category = (await this.load()).categories.get(id);
    return (locale === 'hi' && category?.nameHi) || category?.name;
  }

  /** The given categories and everything below them. */
  async withDescendants(ids: string[]): Promise<string[]> {
    const { categories } = await this.load();
    const result = new Set(ids);
    for (let grew = true; grew;) {
      grew = false;
      for (const [id, c] of categories) {
        if (c.parentId && result.has(c.parentId) && !result.has(id)) {
          result.add(id);
          grew = true;
        }
      }
    }
    return [...result];
  }

  private load(): Promise<Taxonomy> {
    if (!this.cache || Date.now() - this.cachedAt > CACHE_MS) {
      this.cachedAt = Date.now();
      this.cache = this.read().catch((error: unknown) => {
        this.cache = undefined;
        throw error;
      });
    }
    return this.cache;
  }

  private async read(): Promise<Taxonomy> {
    const [categories, aliases] = await Promise.all([
      this.prisma.category.findMany({ where: { isActive: true } }),
      this.prisma.termAlias.findMany({
        where: { category: { isActive: true } },
        include: { category: true },
      }),
    ]);
    return {
      categories: new Map(categories.map((c) => [c.id, c])),
      aliases: aliases.map((a) => ({
        term: a.term,
        words: a.normalizedTerm.split(' '),
        categoryId: a.categoryId!,
        kind: a.category!.kind,
      })),
    };
  }
}
