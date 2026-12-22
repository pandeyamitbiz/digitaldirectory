'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { text } from '@/lib/text';

export default function NotFound() {
  const lang = useParams().lang === 'hi' ? 'hi' : 'en';
  const t = text(lang);
  return (
    <div className="message">
      <h1>{t.missing}</h1>
      <p>{t.missingBody}</p>
      <Link className="button" href={`/${lang}`}>
        {t.home}
      </Link>
    </div>
  );
}
