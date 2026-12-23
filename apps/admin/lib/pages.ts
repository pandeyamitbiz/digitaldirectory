import 'server-only';
import { api } from './api';
import type { HelpPage, Page } from './types';

/** The API lists pages but has no call for a single one. There are few of them. */
export async function findPage(slug: string, locale: string) {
  let cursor: string | undefined;
  do {
    const page: Page<HelpPage> = await api('/admin/content', {
      query: { cursor },
    });
    const found = page.items.find(
      (p) => p.slug === slug && p.locale === locale,
    );
    if (found) return found;
    cursor = page.nextCursor;
  } while (cursor);
  return undefined;
}
