import type { Metadata } from 'next';
import { PlaceBar } from '@/components/place-bar';
import { Filters, ResultList, withQuery } from '@/components/results';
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
  const t = text(lang);
  return pageMeta(lang, '/offices', t.offices, t.officesBody);
}

export default async function Offices({ params, searchParams }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  const query = await readQuery(searchParams);
  const place = await getPlace();
  const results = await search('/authorities', lang, {
    q: query.q?.slice(0, 200),
    locationId: place?.id,
    verifiedOnly: query.verified && 'true',
    cursor: query.cursor,
  });
  return (
    <>
      <h1>{t.offices}</h1>
      <p className="muted">{t.officesBody}</p>
      <Filters lang={lang} query={query} />
      <PlaceBar
        lang={lang}
        back={withQuery('/offices', { ...query, cursor: undefined })}
      />
      <ResultList lang={lang} path="/offices" query={query} results={results} />
    </>
  );
}
