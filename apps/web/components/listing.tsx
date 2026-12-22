import Link from 'next/link';
import { channelLink, date } from '@/lib/format';
import { type Lang, local, nameOf, text, titleOf } from '@/lib/text';
import type { Channel, Freshness, Post, Summary } from '@/lib/types';

export function FreshnessLine({
  lang,
  value,
}: {
  lang: Lang;
  value: Freshness;
}) {
  const t = text(lang);
  return (
    <p className="freshness">
      {value.lastVerifiedAt
        ? `${t.checked}: ${date(lang, value.lastVerifiedAt)}`
        : t.notChecked}
      {value.sourceName && (
        <>
          {' · '}
          {t.source}:{' '}
          {value.sourceUrl?.startsWith('http') ? (
            <a href={value.sourceUrl} rel="noopener nofollow">
              {value.sourceName}
            </a>
          ) : (
            value.sourceName
          )}
        </>
      )}
      {value.state !== 'FRESH' && (
        <strong className="stale">
          {value.state === 'EXPIRED' ? t.expired : t.due}
        </strong>
      )}
    </p>
  );
}

export function Status({
  lang,
  item,
}: {
  lang: Lang;
  item: Summary | Omit<Summary, 'category'>;
}) {
  const t = text(lang);
  const badge = item.badges[0];
  if (!badge && item.openNow === undefined) return null;
  return (
    <p className="status">
      {badge && (
        <span className="tag trust" title={badge.scope}>
          ✓ {t.verified} {date(lang, badge.verifiedAt)}
        </span>
      )}
      {item.openNow !== undefined && (
        <span className={item.openNow ? 'tag open' : 'tag'}>
          {item.openNow ? t.openNow : t.closedNow}
        </span>
      )}
    </p>
  );
}

export function ListingCard({ lang, item }: { lang: Lang; item: Summary }) {
  const about = [
    item.category && nameOf(lang, item.category),
    item.location && nameOf(lang, item.location),
  ].filter(Boolean);
  return (
    <li className="card">
      <h3>
        <Link href={`/${lang}/listing/${item.id}`}>{titleOf(lang, item)}</Link>
      </h3>
      {about.length > 0 && <p className="muted">{about.join(' · ')}</p>}
      {item.summary && <p>{item.summary}</p>}
      <Status lang={lang} item={item} />
      <FreshnessLine lang={lang} value={item.freshness} />
    </li>
  );
}

const KIND = {
  PHONE: 'call',
  WHATSAPP: 'whatsapp',
  EMAIL: 'email',
  WEBSITE: 'website',
  COMPLAINT_PORTAL: 'complain',
} as const;

export function Channels({
  lang,
  items,
  name,
}: {
  lang: Lang;
  items: Channel[];
  name: string;
}) {
  const t = text(lang);
  const links = items.flatMap((c) => {
    const href = channelLink(c);
    return href ? [{ ...c, href }] : [];
  });
  return (
    <ul className="channels">
      {links.map((c, i) => (
        <li key={c.id}>
          <a
            className={i === 0 ? 'button' : 'button quiet'}
            href={c.href}
            rel="noopener nofollow"
          >
            <span>
              {c.label ?? t[KIND[c.kind]]}
              <span className="hidden"> {name}</span>
            </span>
            <span className="value">{c.value}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function PostBlock({ lang, post }: { lang: Lang; post: Post }) {
  const title = local(lang, post.title, post.titleHi);
  return (
    <>
      <p>
        <Link href={`/${lang}/listing/${post.id}`}>{title}</Link>
        {post.currentOfficer && (
          <span className="muted">
            {' '}
            · {text(lang).officer}: {post.currentOfficer}
          </span>
        )}
      </p>
      <Channels lang={lang} items={post.publicChannels} name={title} />
    </>
  );
}
