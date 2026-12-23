import 'server-only';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { visitorAddress } from './format';
import type { Lang } from './text';
import type {
  AppConfig,
  Category,
  ContactCheck,
  Duty,
  Helpline,
  Listing,
  PlaceNode,
  Results,
  Summary,
} from './types';

const BASE = process.env.API_BASE_URL ?? 'http://localhost:3000/api/v1';
const KEY = process.env.WEB_CLIENT_KEY ?? '';
const HOPS = Number(process.env.TRUST_PROXY_HOPS ?? 1);

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`The API answered ${status}`);
  }
}

type Query = Record<string, string | undefined>;

interface Options {
  query?: Query;
  lang?: Lang;
  body?: unknown;
  /** Seconds one answer may serve every visitor. Without it each call is fresh. */
  shared?: number;
}

async function call<T>(path: string, o: Options = {}): Promise<T> {
  const query = new URLSearchParams(
    Object.entries(o.query ?? {}).filter((e): e is [string, string] =>
      Boolean(e[1]),
    ),
  );
  // Shared answers leave the visitor out, or each visitor would get a copy of their own.
  const visitor = o.shared
    ? undefined
    : visitorAddress((await headers()).get('x-forwarded-for'), HOPS);
  const response = await fetch(`${BASE}${path}?${query}`, {
    method: o.body ? 'POST' : 'GET',
    ...(o.shared
      ? { next: { revalidate: o.shared } }
      : { cache: 'no-store' as const }),
    headers: {
      'Accept-Language': o.lang ?? 'en',
      ...(visitor && KEY
        ? { 'X-Visitor-Address': visitor, 'X-Web-Key': KEY }
        : {}),
      ...(o.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: o.body ? JSON.stringify(o.body) : undefined,
  });
  if (!response.ok) throw new ApiError(response.status);
  return (await response.json()) as T;
}

/** Shows the 404 page for an id that is wrong, or no longer public. */
const orNotFound = (error: unknown): never => {
  if (error instanceof ApiError && [400, 404].includes(error.status))
    notFound();
  throw error;
};

export const getConfig = cache(() =>
  call<AppConfig>('/app-config', { shared: 60 }),
);

export const getCategories = cache(
  async (kind: 'BUSINESS' | 'RESPONSIBILITY') =>
    (
      await call<{ items: Category[] }>('/categories', {
        query: { kind },
        shared: 300,
      })
    ).items,
);

export const getPlaces = async (query: Query) =>
  (await call<{ items: PlaceNode[] }>('/locations', { query, shared: 300 }))
    .items;

export const search = (
  path: '/directory/search' | '/businesses' | '/authorities',
  lang: Lang,
  query: Query,
) =>
  call<Results>(path, { lang, query })
    .catch((error) => {
      // A "show more" link works for 15 minutes. After that the list starts again.
      if (query.cursor && error instanceof ApiError && error.status === 400)
        return call<Results>(path, {
          lang,
          query: { ...query, cursor: undefined },
        });
      throw error;
    })
    .catch(orNotFound);

export const getListing = cache((id: string, lang: Lang) =>
  call<Listing>(`/directory/entities/${encodeURIComponent(id)}`, {
    lang,
  }).catch(orNotFound),
);

export const getDuty = cache((id: string, lang: Lang) =>
  call<Duty>(`/responsibilities/${encodeURIComponent(id)}`, { lang }).catch(
    orNotFound,
  ),
);

export const findDuties = (lang: Lang, query: Query) =>
  call<{ items: Duty[]; needsLocation: string[] }>('/responsibilities/search', {
    lang,
    query,
  }).catch(orNotFound);

export const getHelplines = async (locationId?: string) =>
  (
    await call<{ items: Helpline[] }>('/emergency', {
      query: { locationId },
    }).catch(orNotFound)
  ).items;

export const checkContact = (value: string, lang: Lang) =>
  call<ContactCheck>('/official-channels/check', { lang, body: { value } });

export interface PublicPage {
  kind: 'LISTING' | 'RESPONSIBILITY';
  id: string;
  type: Summary['type'];
}

export async function getPublicPages(): Promise<PublicPage[]> {
  const pages: PublicPage[] = [];
  let cursor: string | undefined;
  do {
    const page: { items: PublicPage[]; nextCursor?: string } = await call(
      '/directory/public-pages',
      { query: { cursor } },
    );
    pages.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  return pages;
}
