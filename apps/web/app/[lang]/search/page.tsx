import type { Metadata } from 'next';
import { PlaceBar } from '@/components/place-bar';
import { Filters, OpenNow, ResultList, withQuery } from '@/components/results';
import { search } from '@/lib/api';
import {
  getPlace,
  langOf,
  pageMeta,
  readQuery,
  type SearchParams,
} from '@/lib/page';
import { text } from '@/lib/text';

type Props = { params: Promise<{ lang: string }>; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await langOf(params);
  return pageMeta(lang, '/search', text(lang).search, undefined, false);
}

export default async function Search({ params, searchParams }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  const query = await readQuery(searchParams);
  const q = query.q?.slice(0, 200);
  const place = await getPlace();
  const results = q
    ? await search('/directory/search', lang, {
        q,
        locationId: place?.id,
        verifiedOnly: query.verified && 'true',
        openNow: query.open && 'true',
        cursor: query.cursor,
      })
    : undefined;
  return (
    <>
      <h1>{q ? t.resultsFor(q) : t.search}</h1>
      <Filters lang={lang} query={query}>
        <OpenNow lang={lang} query={query} />
      </Filters>
      <PlaceBar
        lang={lang}
        back={withQuery('/search', { ...query, cursor: undefined })}
      />
      {results && (
        <ResultList
          lang={lang}
          path="/search"
          query={query}
          results={results}
        />
      )}
    </>
  );
}
