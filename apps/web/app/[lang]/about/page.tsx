import type { Metadata } from 'next';
import { getConfig } from '@/lib/api';
import { langOf, pageMeta } from '@/lib/page';
import { text } from '@/lib/text';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await langOf(params);
  const t = text(lang);
  return pageMeta(lang, '/about', t.about, t.aboutBody[0]);
}

export default async function About({ params }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  const { grievanceContact } = await getConfig();
  return (
    <article>
      <h1>{t.about}</h1>
      {t.aboutBody.map((line) => (
        <p key={line}>{line}</p>
      ))}
      {grievanceContact && (
        <section>
          <h2>{t.mistake}</h2>
          <p>
            {t.mistakeBody} <strong>{grievanceContact}</strong>
          </p>
        </section>
      )}
    </article>
  );
}
