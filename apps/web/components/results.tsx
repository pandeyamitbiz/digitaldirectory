import Link from 'next/link';
import type { ReactNode } from 'react';
import { type Lang, text } from '@/lib/text';
import type { Results } from '@/lib/types';
import { ListingCard } from './listing';
import { Message } from './message';

type Query = Record<string, string | undefined>;

export const withQuery = (path: string, query: Query) => {
  const search = new URLSearchParams(
    Object.entries(query).filter((e): e is [string, string] => Boolean(e[1])),
  ).toString();
  return search ? `${path}?${search}` : path;
};

/** Filters work as a plain form, so they need no script. */
export function Filters({
  lang,
  query,
  children,
}: {
  lang: Lang;
  query: Query;
  children?: ReactNode;
}) {
  const t = text(lang);
  return (
    <form className="filters" role="search">
      <label>
        {t.searchLabel}
        <input
          type="search"
          name="q"
          defaultValue={query.q}
          maxLength={200}
          enterKeyHint="search"
        />
      </label>
      {children}
      <label className="tick">
        <input
          type="checkbox"
          name="verified"
          value="1"
          defaultChecked={query.verified === '1'}
        />
        {t.verified}
      </label>
      <button>{t.search}</button>
    </form>
  );
}

export function OpenNow({ lang, query }: { lang: Lang; query: Query }) {
  return (
    <label className="tick">
      <input
        type="checkbox"
        name="open"
        value="1"
        defaultChecked={query.open === '1'}
      />
      {text(lang).openNow}
    </label>
  );
}

export function ResultList({
  lang,
  path,
  query,
  results,
}: {
  lang: Lang;
  path: string;
  query: Query;
  results: Results;
}) {
  const t = text(lang);
  if (results.restrictedReason)
    return (
      <Message title={t.noResults}>
        <p>{t.contactPattern}</p>
        <Link className="button" href={`/${lang}/check`}>
          {t.check}
        </Link>
      </Message>
    );
  if (!results.items.length)
    return (
      <Message title={t.noResults}>
        <p>{t.noResultsBody}</p>
      </Message>
    );
  return (
    <section aria-labelledby="results">
      <h2 id="results">{t.results}</h2>
      {results.interpretedAs.length > 0 && (
        <p className="muted">
          {t.understood}: {results.interpretedAs.join(', ')}
        </p>
      )}
      <ul className="cards">
        {results.items.map((item) => (
          <ListingCard key={item.id} lang={lang} item={item} />
        ))}
      </ul>
      {results.nextCursor && (
        <Link
          className="button quiet"
          rel="nofollow"
          href={withQuery(`/${lang}${path}`, {
            ...query,
            cursor: results.nextCursor,
          })}
        >
          {t.more}
        </Link>
      )}
    </section>
  );
}
