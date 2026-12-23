'use client';

import { type EvidenceState, showEvidence } from '@/lib/people-actions';
import { CLAIM_METHODS, word } from '@/lib/words';
import { Message, useForm } from './action-form';

/** Shows what someone sent as proof, once asked for. Each look is written to the audit log. */
export function EvidenceForm({
  kind,
  id,
}: {
  kind: 'business-claims' | 'verifications';
  id: string;
}) {
  const { state, pending, onSubmit } = useForm<EvidenceState>(showEvidence, {});
  if (state.shown) {
    const { method, issuer, reference, note } = state.shown;
    const rows = [
      ['How to check', method && word(CLAIM_METHODS, method)],
      ['Issued by', issuer],
      ['Number', reference],
      ['Note', note],
    ];
    return (
      <dl role="status">
        {rows.map(([name, value]) =>
          value ? (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
    );
  }
  return (
    <form onSubmit={onSubmit} aria-busy={pending}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <button disabled={pending}>Show what they sent</button>
      <Message state={state} />
    </form>
  );
}
