import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Channels,
  FreshnessLine,
  PostBlock,
  Status,
} from '@/components/listing';
import { getListing } from '@/lib/api';
import { date, day, hours, price, scriptJson, webAddress } from '@/lib/format';
import { langOf, pageMeta, SITE_URL } from '@/lib/page';
import { type Lang, local, nameOf, text, titleOf } from '@/lib/text';
import type { Listing } from '@/lib/types';

type Props = { params: Promise<{ lang: string; id: string }> };

const addresses = (x: Listing) =>
  x.department
    ? [x.department.officeAddress].filter((a) => a !== undefined)
    : (x.organization?.branches ?? []).flatMap((b) => b.addressLine ?? []);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await langOf(params);
  const x = await getListing((await params).id, lang);
  const about = [
    x.categories[0] && nameOf(lang, x.categories[0]),
    x.location && nameOf(lang, x.location),
  ].filter(Boolean);
  return pageMeta(
    lang,
    `/listing/${x.id}`,
    titleOf(lang, x) + (x.location ? `, ${nameOf(lang, x.location)}` : ''),
    x.summary ?? about.join(', '),
  );
}

const SCHEMA = {
  ORGANIZATION: 'LocalBusiness',
  DEPARTMENT: 'GovernmentOffice',
  DESIGNATION: 'GovernmentOffice',
  HELPLINE: 'Organization',
};

/** What search engines read. Holds only what the page itself shows. */
function structuredData(lang: Lang, x: Listing) {
  const address = addresses(x)[0];
  return {
    '@context': 'https://schema.org',
    '@type': SCHEMA[x.type],
    name: titleOf(lang, x),
    description: x.summary,
    url: `${SITE_URL}/${lang}/listing/${x.id}`,
    telephone: x.publicChannels.find((c) => c.kind === 'PHONE')?.value,
    address: address && {
      '@type': 'PostalAddress',
      streetAddress: address,
      addressLocality: x.location && nameOf(lang, x.location),
      addressCountry: 'IN',
    },
  };
}

export default async function ListingPage({ params }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  const x = await getListing((await params).id, lang);
  const name = titleOf(lang, x);
  const website = webAddress(x.organization?.website);
  const procedure =
    x.department?.complaintProcedure &&
    local(
      lang,
      x.department.complaintProcedure,
      x.department.complaintProcedureHi,
    );
  // A post's own page repeats its contacts above, so only its holder is new.
  const own = x.type === 'DESIGNATION';
  const posts = x.department?.designations ?? [];
  const officer = own
    ? posts.find((p) => p.id === x.id)?.currentOfficer
    : undefined;
  return (
    <article>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: scriptJson(structuredData(lang, x)),
        }}
      />
      <h1>{name}</h1>
      <p className="muted">
        {[...x.categories, ...(x.location ? [x.location] : [])]
          .map((c) => nameOf(lang, c))
          .join(' · ')}
      </p>
      {officer && (
        <p>
          {t.officer}: <strong>{officer}</strong>
        </p>
      )}
      <Status lang={lang} item={x} />
      {x.summary && <p>{x.summary}</p>}
      <section>
        <h2>{t.contact}</h2>
        {x.publicChannels.length > 0 && (
          <Channels lang={lang} items={x.publicChannels} name={name} />
        )}
        {website && (
          <a className="button quiet" href={website} rel="noopener nofollow">
            {t.website}
          </a>
        )}
        {!x.publicChannels.length && !website && <p>{t.noContact}</p>}
      </section>
      {procedure && (
        <section>
          <h2>{t.howToComplain}</h2>
          <p className="lines">{procedure}</p>
          <Link href={`/${lang}/responsible`}>{t.responsible}</Link>
        </section>
      )}
      {!own && posts.length > 0 && (
        <section>
          <h2>{t.posts}</h2>
          <ul className="steps">
            {posts.map((p) => (
              <li key={p.id}>
                <PostBlock lang={lang} post={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {x.services && x.services.length > 0 && (
        <section>
          <h2>{t.services}</h2>
          <ul className="steps">
            {x.services.map((s) => (
              <li key={s.name}>
                <strong>{nameOf(lang, s)}</strong>{' '}
                <span className="muted">{price(lang, s)}</span>
                {s.description && <p>{s.description}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {x.hours && x.hours.length > 0 && (
        <section>
          <h2>{t.hours}</h2>
          <table>
            <tbody>
              {x.hours.map((h, i) => (
                <tr key={i}>
                  <th scope="row">
                    {h.specialDate
                      ? date(lang, h.specialDate)
                      : day(lang, h.dayOfWeek ?? 0)}
                  </th>
                  <td>{hours(lang, h)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {addresses(x).length > 0 && (
        <section>
          <h2>{t.address}</h2>
          {addresses(x).map((a) => (
            <address key={a}>{a}</address>
          ))}
        </section>
      )}
      <FreshnessLine lang={lang} value={x.freshness} />
    </article>
  );
}
