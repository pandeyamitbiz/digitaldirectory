import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { type ReactNode, Suspense } from 'react';
import '@/app/globals.css';
import { LanguageLink, Nav } from '@/components/nav';
import { getConfig } from '@/lib/api';
import { SITE_URL } from '@/lib/page';
import { isLang, text } from '@/lib/text';

type Params = Promise<{ lang: string }>;

/** The page answers 404 for an unknown language. That answer still needs a layout. */
async function layoutLang(params: Params) {
  const { lang } = await params;
  return isLang(lang) ? lang : 'en';
}

export const viewport: Viewport = { themeColor: '#142d38' };

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const t = text(await layoutLang(params));
  const { features } = await getConfig();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t.appName, template: `%s | ${t.appName}` },
    description: t.tagline,
    // Invented listings must never reach a search engine.
    robots: features.sampleData ? { index: false, follow: false } : undefined,
    formatDetection: { telephone: false },
  };
}

export default async function Layout({
  params,
  children,
}: {
  params: Params;
  children: ReactNode;
}) {
  const lang = await layoutLang(params);
  const t = text(lang);
  const { features } = await getConfig();
  return (
    <html lang={lang}>
      <body>
        <a className="skip" href="#content">
          {t.skip}
        </a>
        {features.sampleData && (
          <p className="sample" role="note">
            {t.sampleBanner}
          </p>
        )}
        <header>
          <div className="wrap">
            <Link className="brand" href={`/${lang}`}>
              <img src="/mark.svg" alt="" width={32} height={32} />
              {t.appName}
            </Link>
            <Suspense>
              <LanguageLink lang={lang} />
            </Suspense>
            <Nav lang={lang} />
          </div>
        </header>
        <main id="content" className="wrap" tabIndex={-1}>
          {children}
        </main>
        <footer>
          <div className="wrap">
            <Link href={`/${lang}/about`}>{t.about}</Link>
            <Link href={`/${lang}/check`}>{t.check}</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
