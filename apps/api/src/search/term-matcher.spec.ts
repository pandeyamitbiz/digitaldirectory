import { readFileSync } from 'node:fs';
import { normalizeText } from '../common/text.js';
import { type Alias, editDistance, matchTerms } from './term-matcher.js';

const data = (file: string) =>
  readFileSync(new URL(`../../../../data/${file}`, import.meta.url), 'utf8');

const aliases: Alias[] = Object.values(
  JSON.parse(data('taxonomy/categories.json')) as Record<
    string,
    { slug: string; name: string; nameHi: string; aliases: string[] }[]
  >,
).flatMap((list) =>
  list.flatMap((c) =>
    [c.name, c.nameHi, ...c.aliases].map((term) => ({
      term,
      words: normalizeText(term).split(' '),
      categoryId: c.slug,
    })),
  ),
);
const match = (q: string) =>
  matchTerms(normalizeText(q).split(' '), aliases).map((m) => m.categoryId);

it('counts swaps of neighbouring letters as one edit', () => {
  expect(editDistance('plumber', 'plubmer')).toBe(1);
  expect(editDistance('', 'abc')).toBe(3);
});

it('prefers the longer term', () => {
  expect(match('fridge repair')).toEqual(['appliance-repair']);
  expect(match('repair')).toEqual(['repair-services']);
});

it('does not turn short or known words into other words', () => {
  expect(match('tank')).toEqual([]);
  expect(match('hotel')).toEqual(['stay']);
});

describe('evaluation set', () => {
  const rows = data('taxonomy/search-evaluation.tsv')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map(
      (l) => l.split('\t') as [locale: string, query: string, expected: string],
    );

  it.each(['en', 'hi'])('reaches 75%% in %s', (locale) => {
    const mine = rows.filter((r) => r[0] === locale);
    const missed = mine.filter(
      ([, q, expected]) => !match(q).includes(expected),
    );
    expect(mine.length).toBe(50);
    expect(
      1 - missed.length / mine.length,
      `Missed: ${missed.map((m) => m[1]).join('; ')}`,
    ).toBeGreaterThanOrEqual(0.75);
    console.log(
      `${locale}: ${mine.length - missed.length}/${mine.length}. Missed: ${missed.map((m) => m[1]).join('; ')}`,
    );
  });
});
