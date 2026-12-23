export interface Alias {
  term: string;
  words: string[];
  /** The category or skill this term names. */
  targetId: string;
}

export interface TermMatch {
  targetId: string;
  term: string;
  /** Letters corrected to make this match. 0 means it was spelled as we know it. */
  edits: number;
}

/** Edits allowed for a word. Short words must be exact, or "bank" becomes "tank". */
const allowedEdits = (length: number) =>
  length >= 8 ? 2 : length >= 5 ? 1 : 0;

/**
 * Finds the everyday terms inside a query. Every word of a term must be in the
 * query. When one match uses a subset of another's words, the longer one wins,
 * so "fridge repair" does not also bring in "repair".
 */
export function matchTerms(
  queryWords: string[],
  aliases: Alias[],
): TermMatch[] {
  const vocabulary = new Set(aliases.flatMap((a) => a.words));
  const found: (TermMatch & { used: Set<number> })[] = [];

  for (const alias of aliases) {
    const used = new Set<number>();
    let edits = 0;
    const complete = alias.words.every((word) => {
      let index = queryWords.indexOf(word);
      if (index < 0) {
        // A query word that is itself a known term is not a misspelling of another one.
        index = queryWords.findIndex(
          (q) =>
            !vocabulary.has(q) &&
            q[0] === word[0] &&
            editDistance(q, word) <=
              allowedEdits(Math.min(q.length, word.length)),
        );
        if (index >= 0) edits += editDistance(queryWords[index]!, word);
      }
      if (index >= 0) used.add(index);
      return index >= 0;
    });
    if (complete && used.size)
      found.push({
        targetId: alias.targetId,
        term: alias.term,
        edits,
        used,
      });
  }

  const best = found.filter(
    (m) =>
      !found.some(
        (o) =>
          o.used.size > m.used.size && [...m.used].every((i) => o.used.has(i)),
      ),
  );
  const byTarget = new Map<string, TermMatch>();
  for (const { targetId, term, edits } of best) {
    const existing = byTarget.get(targetId);
    if (!existing || edits < existing.edits)
      byTarget.set(targetId, { targetId, term, edits });
  }
  return [...byTarget.values()];
}

/** Insertions, deletions, substitutions and swaps of neighbouring letters. */
export function editDistance(a: string, b: string): number {
  const rows: number[][] = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(
        rows[i - 1]![j]! + 1,
        row[j - 1]! + 1,
        rows[i - 1]![j - 1]! + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d = Math.min(d, rows[i - 2]![j - 2]! + 1);
      row.push(d);
    }
    rows.push(row);
  }
  return rows[a.length]![b.length]!;
}
