import type { Metadata } from 'next';
import { Channels, FreshnessLine } from '@/components/listing';
import { Message } from '@/components/message';
import { PlaceBar } from '@/components/place-bar';
import { getHelplines } from '@/lib/api';
import { getPlace, langOf, pageMeta } from '@/lib/page';
import { nameOf, text, titleOf } from '@/lib/text';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await langOf(params);
  const t = text(lang);
  return pageMeta(lang, '/emergency', t.emergencyTitle, t.emergencyBody);
}

export default async function Emergency({ params }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  const items = await getHelplines((await getPlace())?.id);
  const groups = [
    [t.official, items.filter((h) => h.serviceClass === 'OFFICIAL'), undefined],
    [
      t.commercial,
      items.filter((h) => h.serviceClass !== 'OFFICIAL'),
      t.commercialNote,
    ],
  ] as const;
  return (
    <>
      <h1>{t.emergencyTitle}</h1>
      <p className="muted">{t.emergencyBody}</p>
      <PlaceBar lang={lang} back="/emergency" />
      {items.length === 0 && (
        <Message title={t.noEmergency}>
          <p>{t.noEmergencyBody}</p>
        </Message>
      )}
      {groups.map(
        ([title, list, note]) =>
          list.length > 0 && (
            <section key={title}>
              <h2>{title}</h2>
              {note && <p className="muted">{note}</p>}
              <ul className="cards">
                {list.map((h) => (
                  <li className="card" key={h.id}>
                    <h3>{titleOf(lang, h)}</h3>
                    <p className="muted">
                      {nameOf(lang, h.category)}
                      {h.is24x7 && ` · ${t.allHours}`}
                    </p>
                    <Channels
                      lang={lang}
                      items={h.channels}
                      name={titleOf(lang, h)}
                    />
                    <FreshnessLine lang={lang} value={h.freshness} />
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </>
  );
}
