'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { type Lang, text } from '@/lib/text';

const LINKS = [
  ['/emergency', 'emergency'],
  ['/responsible', 'responsible'],
  ['/offices', 'offices'],
  ['/businesses', 'businesses'],
  ['/check', 'check'],
] as const;

export function Nav({ lang }: { lang: Lang }) {
  const path = usePathname();
  const t = text(lang);
  return (
    <nav aria-label={t.menu}>
      <ul>
        {LINKS.map(([to, label]) => (
          <li key={to}>
            <Link
              href={`/${lang}${to}`}
              aria-current={
                path.startsWith(`/${lang}${to}`) ? 'page' : undefined
              }
            >
              {t[label]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The same page in the other language. A full load, so the page's language changes with it. */
export function LanguageLink({ lang }: { lang: Lang }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  const other = lang === 'en' ? 'hi' : 'en';
  return (
    <a
      className="language"
      lang={other}
      hrefLang={other}
      href={`/${other}${path.replace(/^\/(en|hi)/, '')}${query && `?${query}`}`}
    >
      {other === 'hi' ? 'हिन्दी' : 'English'}
    </a>
  );
}
