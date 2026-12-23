'use client';

import { useEffect, useState } from 'react';
import { revealDetail, type RevealState } from '@/lib/people-actions';
import { Message, useForm } from './action-form';

/** Shows one private detail for a few minutes. It is never part of the page itself. */
export function RevealForm({
  accountId,
  cases,
  hasEmail,
}: {
  accountId: string;
  cases: { id: string; label: string }[];
  hasEmail: boolean;
}) {
  const { state, pending, onSubmit } = useForm<RevealState>(revealDetail, {});
  const [hidden, setHidden] = useState<RevealState>();
  const shown = state === hidden ? undefined : state.shown;

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(
      () => setHidden(state),
      new Date(shown.expiresAt).getTime() - Date.now(),
    );
    return () => clearTimeout(timer);
  }, [shown, state]);

  if (shown)
    return (
      <div className="message" role="status">
        <p>
          <strong>{shown.value}</strong>
        </p>
        <p>It is hidden again after five minutes.</p>
        <button type="button" onClick={() => setHidden(state)}>
          Hide now
        </button>
      </div>
    );
  return (
    <form onSubmit={onSubmit} aria-busy={pending}>
      <fieldset disabled={pending}>
        <input type="hidden" name="id" value={accountId} />
        <label>
          Detail
          <select name="field">
            <option value="PHONE">Phone number</option>
            {hasEmail ? <option value="EMAIL">Email address</option> : null}
          </select>
        </label>
        <label>
          For which case
          <select name="caseId">
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Why you need it
          <input name="reason" minLength={10} maxLength={500} required />
        </label>
        <button>Show it</button>
      </fieldset>
      <Message state={state} />
    </form>
  );
}
