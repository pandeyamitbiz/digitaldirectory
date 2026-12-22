const DEVANAGARI_ZERO = 0x0966;

/** Lower case, Latin digits, no punctuation, single spaces. Used for queries and for stored aliases. */
export function normalizeText(text: string): string {
  return latinDigits(text.normalize('NFKC'))
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

export function latinDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) =>
    String(d.charCodeAt(0) - DEVANAGARI_ZERO),
  );
}

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
// Digits with the separators people type between them.
const DIGIT_RUN = /\d(?:[\s().+-]*\d){9,}/;

/** True for text holding an email address or ten or more digits: a phone, Aadhaar or similar number. */
export function hasContactPattern(text: string): boolean {
  const t = latinDigits(text.normalize('NFKC'));
  return EMAIL.test(t) || DIGIT_RUN.test(t);
}

/** Query text that is safe to keep for quality measurement. */
export function sanitizeQuery(text: string): string {
  return latinDigits(text.normalize('NFKC'))
    .replace(new RegExp(EMAIL, 'g'), '[email]')
    .replace(/\+?\d(?:[\s().+-]*\d){5,}/g, '[number]')
    .slice(0, 200);
}

/** Words that say "I am asking", not "I am asking about this". */
const FILLER = new Set(
  (
    'a an the i me my we our you is are was am be do does did can could will to for of in on at near nearby by with and or ' +
    'who what where when how which whom need want looking look find search get give show tell please some someone somebody any anyone ' +
    'handles handle responsible complaint complaints issue problem resolve resolved contact number ' +
    'hai hain ho ka ki ke ko se me mein par kaun kahan kaise kya chahiye karna karne wala wale mera meri ' +
    'है हैं हो का की के को से में पर कौन कहाँ कहां कैसे क्या चाहिए करना मेरा मेरी मुझे शिकायत'
  ).split(' '),
);

/** Meaningful words of a normalized query. Falls back to every word when all are filler. */
export function keywords(normalized: string): string[] {
  const words = normalized.split(' ').filter(Boolean);
  const kept = words.filter((w) => !FILLER.has(w));
  return kept.length ? kept : words;
}
