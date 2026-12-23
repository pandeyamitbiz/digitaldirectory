import 'server-only';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { getConfig } from './api';
import { isLang, type Lang, text } from './text';
import type { Place } from './types';

export const SITE_URL = (
  process.env.SITE_URL ?? 'http://localhost:3200'
).replace(/\/$/, '');

export const PLACE_COOKIE = 'dd_place';
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function langOf(params: Promise<{ lang: string }>): Promise<Lang> {
  const { lang } = await params;
  return isLang(lang) ? lang : notFound();
}

/** Reads a place the visitor sent back. Anything else counts as no choice. */
export function parsePlace(value: unknown): Place | undefined {
  try {
    const { id, type, name, nameHi } = JSON.parse(String(value));
    if (!UUID.test(id) || typeof name !== 'string') return undefined;
    return {
      id,
      type: String(type),
      name: name.slice(0, 200),
      ...(typeof nameHi === 'string' ? { nameHi: nameHi.slice(0, 200) } : {}),
    };
  } catch {
    return undefined;
  }
}

/** The visitor's place, or the pilot district while there is only one. */
export const getPlace = cache(async (): Promise<Place | undefined> => {
  const chosen = parsePlace((await cookies()).get(PLACE_COOKIE)?.value);
  if (chosen) return chosen;
  const { enabledDistricts } = await getConfig();
  return enabledDistricts.length === 1 ? enabledDistricts[0] : undefined;
});

export type SearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

/** One plain value for each name, trimmed. */
export async function readQuery(
  params: SearchParams,
): Promise<Record<string, string | undefined>> {
  return Object.fromEntries(
    Object.entries(await params).map(([k, v]) => [
      k,
      (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 500) || undefined,
    ]),
  );
}

/** Title, description and the same page in the other language. */
export function pageMeta(
  lang: Lang,
  path: string,
  title: string,
  description?: string,
  index = true,
): Metadata {
  return {
    title: path ? title : { absolute: title },
    description,
    alternates: {
      canonical: `/${lang}${path}`,
      languages: {
        en: `/en${path}`,
        hi: `/hi${path}`,
        'x-default': path ? `/en${path}` : '/',
      },
    },
    openGraph: {
      title,
      description,
      url: `/${lang}${path}`,
      siteName: text(lang).appName,
      locale: lang === 'hi' ? 'hi_IN' : 'en_IN',
      type: 'website',
    },
    // Left out when true, so the site-wide rule of the layout still holds.
    ...(index ? {} : { robots: { index: false, follow: true } }),
  };
}
