import type { Metadata } from 'next';
import { PlaceBar } from '@/components/place-bar';
import { Filters, OpenNow, ResultList, withQuery } from '@/components/results';
import { getCategories, search } from '@/lib/api';
import {
  getPlace,
  langOf,
  pageMeta,
  readQuery,
  type SearchParams,
} from '@/lib/page';
import { nameOf, text } from '@/lib/text';

type Props = { params: Promise<{ lang: string }>; searchParams: SearchParams };

async function chosenCategory(slug: string | undefined) {
  const all = (await getCategories('BUSINESS')).flatMap((c) => [
    c,
    ...(c.children ?? []),
  ]);
  return { all, chosen: all.find((c) => c.slug === slug) };
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const lang = await langOf(params);
  const t = text(lang);
  const { chosen } = await chosenCategory(
    (await readQuery(searchParams)).category,
  );
  return pageMeta(
    lang,
    withQuery('/businesses', { category: chosen?.slug }),
    chosen ? nameOf(lang, chosen) : t.businesses,
    t.businessesBody,
  );
}

export default async function Businesses({ params, searchParams }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  const query = await readQuery(searchParams);
  const { all, chosen } = await chosenCategory(query.category);
  const place = await getPlace();
  const results = await search('/businesses', lang, {
    q: query.q?.slice(0, 200),
    categoryId: chosen?.id,
    locationId: place?.id,
    verifiedOnly: query.verified && 'true',
    openNow: query.open && 'true',
    cursor: query.cursor,
  });
  return (
    <>
      <h1>{chosen ? nameOf(lang, chosen) : t.businesses}</h1>
      <p className="muted">{t.businessesBody}</p>
      <Filters lang={lang} query={query}>
        <label>
          {t.categories}
          <select name="category" defaultValue={chosen?.slug ?? ''}>
            <option value="">{t.all}</option>
            {all.map((c) => (
              <option key={c.id} value={c.slug}>
                {nameOf(lang, c)}
              </option>
            ))}
          </select>
        </label>
        <OpenNow lang={lang} query={query} />
      </Filters>
      <PlaceBar
        lang={lang}
        back={withQuery('/businesses', { ...query, cursor: undefined })}
      />
      <ResultList
        lang={lang}
        path="/businesses"
        query={query}
        results={results}
      />
    </>
  );
}
