'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { checkAction } from '@/lib/actions';
import { date } from '@/lib/format';
import { type Lang, text, titleOf } from '@/lib/text';

export function CheckForm({ lang }: { lang: Lang }) {
  const t = text(lang);
  const [state, action, pending] = useActionState(checkAction, { value: '' });
  const { result, error } = state;
  return (
    <>
      <form action={action} className="filters">
        <input type="hidden" name="lang" value={lang} />
        <label>
          {t.checkLabel}
          <input
            name="value"
            defaultValue={state.value}
            required
            minLength={3}
            maxLength={200}
            autoComplete="off"
            aria-describedby="privacy"
          />
        </label>
        <button disabled={pending}>{t.checkButton}</button>
        <p id="privacy" className="muted">
          {t.checkPrivacy}
        </p>
      </form>
      <div aria-live="polite">
        {error && <p className="notice bad">{error}</p>}
        {result && (
          <div className={result.isOfficial ? 'notice good' : 'notice bad'}>
            <h2>{result.isOfficial ? t.isOfficial : t.notOfficial}</h2>
            {result.entity && (
              <p>
                <Link href={`/${lang}/listing/${result.entity.id}`}>
                  {titleOf(lang, result.entity)}
                </Link>
                {result.entity.freshness.lastVerifiedAt &&
                  ` · ${t.checked}: ${date(lang, result.entity.freshness.lastVerifiedAt)}`}
              </p>
            )}
            <p>{result.advice}</p>
          </div>
        )}
      </div>
    </>
  );
}
