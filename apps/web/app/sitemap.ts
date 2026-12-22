import type { MetadataRoute } from 'next';
import { getConfig, getPublicPages } from '@/lib/api';
import { SITE_URL } from '@/lib/page';

export const dynamic = 'force-dynamic';

const PAGES = [
  '',
  '/emergency',
  '/responsible',
  '/offices',
  '/businesses',
  '/check',
  '/about',
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { features } = await getConfig();
  if (features.sampleData) return [];
  const listings = (await getPublicPages()).map((p) =>
    p.kind === 'LISTING' ? `/listing/${p.id}` : `/responsible/${p.id}`,
  );
  return [...PAGES, ...listings].flatMap((path) => {
    const languages = {
      en: `${SITE_URL}/en${path}`,
      hi: `${SITE_URL}/hi${path}`,
    };
    return Object.values(languages).map((url) => ({
      url,
      alternates: { languages },
    }));
  });
}
