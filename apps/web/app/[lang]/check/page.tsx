import type { Metadata } from 'next';
import { CheckForm } from '@/components/check-form';
import { langOf, pageMeta } from '@/lib/page';
import { text } from '@/lib/text';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await langOf(params);
  const t = text(lang);
  return pageMeta(lang, '/check', t.check, t.checkBody);
}

export default async function Check({ params }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  return (
    <>
      <h1>{t.check}</h1>
      <p>{t.checkBody}</p>
      <CheckForm lang={lang} />
    </>
  );
}
