import type { Metadata } from 'next';
import Link from 'next/link';
import { Message } from '@/components/message';
import { withQuery } from '@/components/results';
import { choosePlace } from '@/lib/actions';
import { getConfig, getPlaces } from '@/lib/api';
import { safePath } from '@/lib/format';
import { langOf, pageMeta, readQuery, type SearchParams } from '@/lib/page';
import { nameOf, text } from '@/lib/text';
import type { Place } from '@/lib/types';

type Props = { params: Promise<{ lang: string }>; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await langOf(params);
  return pageMeta(lang, '/place', text(lang).choosePlace, undefined, false);
}

export default async function PlacePage({ params, searchParams }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  const query = await readQuery(searchParams);
  const back = safePath(lang, query.back);
  const { enabledDistricts } = await getConfig();
  const live = new Set(enabledDistricts.map((d) => d.id));
  const parentId =
    query.in ??
    (enabledDistricts.length === 1 ? enabledDistricts[0]!.id : undefined);
  const found = query.q
    ? (await getPlaces({ q: query.q.slice(0, 200) })).filter(
        (p) => live.has(p.id) || p.ancestors.some((a) => live.has(a.id)),
      )
    : parentId
      ? await getPlaces({ parentId })
      : (await getPlaces({ type: 'DISTRICT' })).filter((p) => live.has(p.id));
  const choices: Place[] =
    query.q || query.in ? found : [...enabledDistricts, ...found];
  const places = found.filter((p) => p.hasChildren);
  const seen = new Set<string>();
  return (
    <>
      <h1>{t.choosePlace}</h1>
      <p className="muted">{t.choosePlaceBody}</p>
      <form className="filters" role="search">
        <input type="hidden" name="back" value={back} />
        <label>
          {t.findPlace}
          <input
            type="search"
            name="q"
            defaultValue={query.q}
            required
            maxLength={200}
          />
        </label>
        <button>{t.search}</button>
      </form>
      {choices.length === 0 && (
        <Message title={t.noPlace}>
          <p>{t.noPlaceBody}</p>
        </Message>
      )}
      <form action={choosePlace}>
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="back" value={back} />
        <ul className="places">
          {choices
            .filter((p) => !seen.has(p.id) && seen.add(p.id))
            .map((p) => {
              const parent = found.find((f) => f.id === p.id)?.ancestors.at(-1);
              return (
                <li key={p.id}>
                  <button
                    className="quiet"
                    name="place"
                    value={JSON.stringify({
                      id: p.id,
                      type: p.type,
                      name: p.name,
                      nameHi: p.nameHi,
                    })}
                  >
                    {nameOf(lang, p)}
                    {parent && (
                      <span className="muted"> {nameOf(lang, parent)}</span>
                    )}
                  </button>
                  {places.some((f) => f.id === p.id) && (
                    <Link
                      href={withQuery(`/${lang}/place`, { in: p.id, back })}
                      rel="nofollow"
                    >
                      {t.inside}{' '}
                      <span className="hidden">{nameOf(lang, p)}</span>
                    </Link>
                  )}
                </li>
              );
            })}
        </ul>
      </form>
    </>
  );
}
