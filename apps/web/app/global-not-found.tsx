import type { Metadata } from 'next';
import { text } from '@/lib/text';
import './globals.css';

export const metadata: Metadata = {
  title: `${text('en').missing} | ${text('en').appName}`,
  robots: { index: false },
};

/** For addresses with no language in them, so it speaks both. */
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <main className="wrap">
          {(['en', 'hi'] as const).map((lang) => (
            <div className="message" lang={lang} key={lang}>
              <h1>{text(lang).missing}</h1>
              <a className="button" href={`/${lang}`}>
                {text(lang).home}
              </a>
            </div>
          ))}
        </main>
      </body>
    </html>
  );
}
