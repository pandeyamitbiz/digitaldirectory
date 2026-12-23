import { type Lang, text } from './text.ts';
import type { Channel, Hours, Service } from './types.ts';

const locale = (lang: Lang) => `${lang}-IN-u-nu-latn`;

/** A calendar date such as 2026-12-22, which has no time zone. */
export const date = (lang: Lang, value: string) =>
  new Intl.DateTimeFormat(locale(lang), {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00Z`));

const time = (lang: Lang, minute: number) =>
  new Intl.DateTimeFormat(locale(lang), {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date((minute % 1440) * 60_000));

/** Day 0 is Sunday. 4 January 1970 was one. */
export const day = (lang: Lang, dayOfWeek: number) =>
  new Intl.DateTimeFormat(locale(lang), {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(1970, 0, 4 + dayOfWeek)));

export function hours(lang: Lang, h: Hours): string {
  const t = text(lang);
  if (h.isClosed || h.opensMinute == null || h.closesMinute == null)
    return t.closed;
  if (h.opensMinute === 0 && h.closesMinute === 1440) return t.allDay;
  const end = time(lang, h.closesMinute);
  const nextDay = h.closesMinute > 1440;
  return `${time(lang, h.opensMinute)} – ${
    !nextDay
      ? end
      : lang === 'hi'
        ? `${t.nextDay} ${end}`
        : `${end} ${t.nextDay}`
  }`;
}

export function price(lang: Lang, s: Service): string | undefined {
  if (s.priceMinPaise == null) return undefined;
  const rupees = (paise: number) =>
    new Intl.NumberFormat(locale(lang), {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: paise % 100 ? 2 : 0,
    }).format(paise / 100);
  const t = text(lang);
  return s.priceMaxPaise == null
    ? t.priceFrom(rupees(s.priceMinPaise))
    : t.priceRange(rupees(s.priceMinPaise), rupees(s.priceMaxPaise));
}

/** Only web addresses become links, so a record can never carry a script. */
export function webAddress(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const url = URL.parse(
    /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`,
  );
  return url && (url.protocol === 'https:' || url.protocol === 'http:')
    ? url.href
    : undefined;
}

export function channelLink(c: Channel): string | undefined {
  const digits = c.value.replace(/[^\d+]/g, '');
  switch (c.kind) {
    case 'PHONE':
      return digits ? `tel:${digits}` : undefined;
    case 'WHATSAPP': {
      const number = digits.replace(/^\+|^0+/, '');
      return number
        ? `https://wa.me/${number.length === 10 ? `91${number}` : number}`
        : undefined;
    }
    case 'EMAIL':
      return `mailto:${encodeURIComponent(c.value).replace('%40', '@')}`;
    default:
      return webAddress(c.value);
  }
}

/** The visitor's address, as the last trusted proxy saw it. */
export function visitorAddress(
  forwardedFor: string | null,
  hops: number,
): string | undefined {
  const chain = (forwardedFor ?? '').split(',').map((a) => a.trim());
  return chain.at(-Math.max(1, hops)) || undefined;
}

/** JSON for a script element. An unescaped < could close it. */
export const scriptJson = (value: unknown) =>
  JSON.stringify(value).replaceAll('<', '\\u003c');

/** A path on this site to return to. Anything else goes to the start page. */
export const safePath = (lang: Lang, path: unknown) =>
  typeof path === 'string' && /^\/(en|hi)(\/[^/\\]|\?|$)/.test(path)
    ? path
    : `/${lang}`;
