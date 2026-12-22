'use client';

import { useParams } from 'next/navigation';
import { text } from '@/lib/text';

export default function ErrorPage() {
  const lang = useParams().lang === 'hi' ? 'hi' : 'en';
  const t = text(lang);
  return (
    <div className="message">
      <h1>{t.error}</h1>
      <p>{t.errorBody}</p>
      <button onClick={() => location.reload()}>{t.retry}</button>
      <p>
        <a href={`/${lang}/place`}>{t.changePlace}</a>
      </p>
    </div>
  );
}
