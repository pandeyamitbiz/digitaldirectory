import type { Metadata } from 'next';
import Link from 'next/link';
import { PlaceBar } from '@/components/place-bar';
import { getCategories } from '@/lib/api';
import { langOf, pageMeta } from '@/lib/page';
import { nameOf, text } from '@/lib/text';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await langOf(params);
  const t = text(lang);
  return pageMeta(lang, '', t.appName, t.tagline);
}

export default async function Home({ params }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  const [problems, businesses] = await Promise.all([
    getCategories('RESPONSIBILITY'),
    getCategories('BUSINESS'),
  ]);
  return (
    <>
      <section className="hero">
        <h1>{t.helpWith}</h1>
        <p>{t.tagline}</p>
        <form action={`/${lang}/search`} role="search" className="search">
          <label htmlFor="q">{t.searchLabel}</label>
          <div>
            <input
              id="q"
              name="q"
              type="search"
              required
              maxLength={200}
              enterKeyHint="search"
            />
            <button>{t.search}</button>
          </div>
        </form>
      </section>
      <PlaceBar lang={lang} back="" />
      <Link className="sos" href={`/${lang}/emergency`}>
        <strong>{t.emergencyTitle}</strong>
        <span>{t.emergencyBody}</span>
      </Link>
      <section aria-labelledby="problems">
        <h2 id="problems">{t.responsible}</h2>
        <p className="muted">{t.problemBody}</p>
        <ul className="tiles duties">
          {problems.map((c) => (
            <li key={c.id}>
              <Link href={`/${lang}/responsible?problem=${c.slug}`}>
                {nameOf(lang, c)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="businesses">
        <h2 id="businesses">{t.businesses}</h2>
        <ul className="tiles">
          {businesses.map((c) => (
            <li key={c.id}>
              <Link href={`/${lang}/businesses?category=${c.slug}`}>
                {nameOf(lang, c)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
