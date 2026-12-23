import type { MetadataRoute } from 'next';
import { getConfig } from '@/lib/api';
import { SITE_URL } from '@/lib/page';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { features } = await getConfig();
  if (features.sampleData) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/*/search', '/*/place'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
