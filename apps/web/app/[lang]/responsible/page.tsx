import type { Metadata } from 'next';
import Link from 'next/link';
import { Channels, FreshnessLine } from '@/components/listing';
import { Message } from '@/components/message';
import { PlaceBar } from '@/components/place-bar';
import { withQuery } from '@/components/results';
import { findDuties, getCategories } from '@/lib/api';
import {
  getPlace,
  langOf,
  pageMeta,
  readQuery,
  type SearchParams,
} from '@/lib/page';
import { local, nameOf, text, titleOf } from '@/lib/text';

type Props = { params: Promise<{ lang: string }>; searchParams: SearchParams };

async function chosenProblem(slug: string | undefined) {
  const all = await getCategories('RESPONSIBILITY');
  return { all, chosen: all.find((c) => c.slug === slug) };
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const lang = await langOf(params);
  const t = text(lang);
  const query = await readQuery(searchParams);
  const { chosen } = await chosenProblem(query.problem);
  return pageMeta(
    lang,
    withQuery('/responsible', { problem: chosen?.slug }),
    chosen ? `${nameOf(lang, chosen)}: ${t.responsible}` : t.responsible,
    t.problemBody,
    !query.q,
  );
}

export default async function Responsible({ params, searchParams }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  const { problem, q } = await readQuery(searchParams);
  const { all, chosen } = await chosenProblem(problem);
  const asked = chosen ? { problem } : { q: q?.slice(0, 200) };
  const here = withQuery('/responsible', asked);
  const place = await getPlace();
  const answer =
    chosen || asked.q
      ? await findDuties(lang, {
          q: asked.q,
          categoryId: chosen?.id,
          locationId: place?.id,
        })
      : undefined;
  return (
    <>
      <h1>{t.responsible}</h1>
      <form className="filters" role="search">
        <label>
          {t.problemLabel}
          <input
            type="search"
            name="q"
            defaultValue={chosen ? undefined : q}
            required
            maxLength={200}
            enterKeyHint="search"
          />
        </label>
        <button>{t.search}</button>
      </form>
      <PlaceBar lang={lang} back={here} />
      {answer && (
        <section aria-labelledby="answer">
          <h2 id="answer">
            {chosen ? nameOf(lang, chosen) : t.resultsFor(q!)}
          </h2>
          {answer.items.length > 0 ? (
            <ul className="cards">
              {answer.items.map((duty) => {
                const office = titleOf(lang, duty.department);
                return (
                  <li className="card" key={duty.id}>
                    <h3>
                      <Link href={`/${lang}/responsible/${duty.id}`}>
                        {local(lang, duty.title, duty.titleHi)}
                      </Link>
                    </h3>
                    <p>
                      {office}{' '}
                      <span className="muted">
                        · {t.covers}: {nameOf(lang, duty.jurisdiction)}
                      </span>
                    </p>
                    <Channels
                      lang={lang}
                      items={duty.publicChannels.slice(0, 2)}
                      name={office}
                    />
                    <FreshnessLine lang={lang} value={duty.freshness} />
                  </li>
                );
              })}
            </ul>
          ) : answer.needsLocation.length > 0 ? (
            <Message title={t.needsPlace}>
              <p>{t.needsPlaceBody}</p>
              <Link
                className="button"
                rel="nofollow"
                href={withQuery(`/${lang}/place`, { back: `/${lang}${here}` })}
              >
                {t.choosePlace}
              </Link>
            </Message>
          ) : (
            <Message title={t.noOffice}>
              <p>{t.noOfficeBody}</p>
            </Message>
          )}
        </section>
      )}
      <section aria-labelledby="problems">
        <h2 id="problems">{t.problem}</h2>
        <ul className="tiles duties">
          {all.map((c) => (
            <li key={c.id}>
              <Link
                href={`/${lang}/responsible?problem=${c.slug}`}
                aria-current={c === chosen ? 'true' : undefined}
              >
                {nameOf(lang, c)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
