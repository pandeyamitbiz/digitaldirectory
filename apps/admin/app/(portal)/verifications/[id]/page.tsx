import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { EvidenceForm } from '@/components/evidence-form';
import { FactRow, History } from '@/components/review';
import { Status } from '@/components/ui';
import { decideVerification } from '@/lib/people-actions';
import { currentAdmin } from '@/lib/api';
import { loadRecord } from '@/lib/listing';
import type { Verification } from '@/lib/types';
import {
  CASE_STATUSES,
  date,
  dateTime,
  VERIFICATION_TYPES,
  word,
} from '@/lib/words';

export const metadata: Metadata = { title: 'Verification' };

export default async function VerificationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [record, me] = await Promise.all([
    params.then((p) => loadRecord<Verification>('verifications', p.id)),
    currentAdmin(),
  ]);
  const isOpen = ['SUBMITTED', 'IN_REVIEW'].includes(record.status);
  const isMine = record.reviewerId === me.id;
  const isBusiness = record.type === 'BUSINESS' || record.type === 'CREDENTIAL';
  return (
    <>
      <h1>{record.subject.displayName}</h1>
      <p>
        {word(VERIFICATION_TYPES, record.type)} verification ·{' '}
        <Status code={record.status} words={CASE_STATUSES} />
      </p>
      <div className="detail">
        <div>
          <dl>
            <FactRow name="What is checked">{record.scope}</FactRow>
            {isBusiness && record.subject.id ? (
              <FactRow name="Listing">
                <Link href={`/listings/${record.subject.id}`}>
                  {record.subject.displayName}
                </Link>
              </FactRow>
            ) : null}
            <FactRow name="Asked on">{dateTime(record.submittedAt)}</FactRow>
            <FactRow name="What they sent">
              {!record.evidenceCount ? (
                'Nothing'
              ) : !isOpen ? (
                'No longer shown after the decision.'
              ) : isMine ? (
                <EvidenceForm kind="verifications" id={record.id} />
              ) : (
                'Take the verification to see it.'
              )}
            </FactRow>
            <FactRow name="Handled by">
              {record.reviewer ?? 'Nobody yet'}
            </FactRow>
            {record.method && record.method !== 'pending' ? (
              <FactRow name="How it was checked">{record.method}</FactRow>
            ) : null}
            {record.verifiedAt ? (
              <FactRow name="Verified on">{date(record.verifiedAt)}</FactRow>
            ) : null}
            {record.expiresAt ? (
              <FactRow name="Valid until">{date(record.expiresAt)}</FactRow>
            ) : null}
            {record.decisionReason ? (
              <FactRow name="Decision">{record.decisionReason}</FactRow>
            ) : null}
          </dl>

          {isOpen && !isMine ? (
            <>
              <h2>Decide</h2>
              <ActionForm action={decideVerification} key="take">
                <input type="hidden" name="id" value={record.id} />
                <input
                  type="hidden"
                  name="reason"
                  value="Taken from the queue"
                />
                <button className="primary" name="decision" value="TAKE">
                  Take this verification
                </button>
              </ActionForm>
            </>
          ) : null}
          {isOpen && isMine ? (
            <>
              <h2>It is correct</h2>
              <ActionForm action={decideVerification} key="verify">
                <input type="hidden" name="id" value={record.id} />
                <label>
                  How you checked it
                  <input
                    name="method"
                    minLength={3}
                    maxLength={200}
                    required
                    placeholder="Looked up the number on the official register"
                  />
                </label>
                <label>
                  What you found
                  <input name="reason" minLength={3} maxLength={500} required />
                </label>
                <label>
                  Valid until <small>One year when left empty</small>
                  <input name="expiresOn" type="date" />
                </label>
                <button className="primary" name="decision" value="VERIFY">
                  Give the badge
                </button>
              </ActionForm>
              <h2>It is not correct</h2>
              <ActionForm action={decideVerification} key="reject">
                <input type="hidden" name="id" value={record.id} />
                <label>
                  Why
                  <input name="reason" minLength={3} maxLength={500} required />
                </label>
                <button name="decision" value="REJECT">
                  Refuse
                </button>
              </ActionForm>
            </>
          ) : null}
          {record.status === 'VERIFIED' ? (
            <>
              <h2>Take the badge back</h2>
              <ActionForm action={decideVerification} key="revoke">
                <input type="hidden" name="id" value={record.id} />
                <label>
                  Why
                  <input name="reason" minLength={3} maxLength={500} required />
                </label>
                <button name="decision" value="REVOKE">
                  Withdraw the badge
                </button>
              </ActionForm>
            </>
          ) : null}
        </div>
        <div>
          <History entries={record.history ?? []} />
        </div>
      </div>
    </>
  );
}
