import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { FactRow, History } from '@/components/review';
import { Status } from '@/components/ui';
import { decidePrivacyRequest } from '@/lib/people-actions';
import { currentAdmin } from '@/lib/api';
import { loadRecord } from '@/lib/listing';
import type { PrivacyRequest } from '@/lib/types';
import {
  CASE_STATUSES,
  date,
  dateTime,
  PRIVACY_TYPES,
  word,
} from '@/lib/words';

export const metadata: Metadata = { title: 'Privacy request' };

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [record, me] = await Promise.all([
    params.then((p) => loadRecord<PrivacyRequest>('privacy-requests', p.id)),
    currentAdmin(),
  ]);
  const isOpen = ['RECEIVED', 'IDENTITY_CHECK', 'IN_PROGRESS'].includes(
    record.status,
  );
  const isMine = record.assigneeId === me.id;
  const erases = record.type === 'ERASURE' && record.userId;
  return (
    <>
      <h1>{word(PRIVACY_TYPES, record.type)}</h1>
      <p>
        Privacy request · <Status code={record.status} words={CASE_STATUSES} />
      </p>
      <div className="detail">
        <div>
          <dl>
            <FactRow name="From">
              {record.userId ? (
                <Link href={`/accounts/${record.userId}`}>
                  {record.userName ?? 'Account without a profile'}
                </Link>
              ) : (
                'Someone without an account'
              )}
            </FactRow>
            {record.details ? (
              <FactRow name="What they said">{record.details}</FactRow>
            ) : null}
            <FactRow name="Received">{dateTime(record.createdAt)}</FactRow>
            <FactRow name="Answer by">{date(record.dueAt)}</FactRow>
            <FactRow name="Handled by">
              {record.assignee ?? 'Nobody yet'}
            </FactRow>
            {record.resolution ? (
              <FactRow name="What was done">{record.resolution}</FactRow>
            ) : null}
          </dl>

          {isOpen ? <h2>Next step</h2> : null}
          {isOpen && !isMine ? (
            <ActionForm action={decidePrivacyRequest} key="take">
              <input type="hidden" name="id" value={record.id} />
              <input type="hidden" name="reason" value="Taken from the queue" />
              <button className="primary" name="decision" value="TAKE">
                {record.assigneeId ? 'Take it over' : 'Take this request'}
              </button>
            </ActionForm>
          ) : null}
          {isOpen && isMine && record.status === 'IDENTITY_CHECK' ? (
            <ActionForm action={decidePrivacyRequest} key="identity">
              <input type="hidden" name="id" value={record.id} />
              <p>
                Make sure that the request comes from the person it is about.
                Nothing may be shown or changed before that.
              </p>
              <label>
                How you made sure, or why you refuse
                <input name="reason" minLength={3} maxLength={2000} required />
              </label>
              <div className="buttons">
                <button
                  className="primary"
                  name="decision"
                  value="IDENTITY_CONFIRMED"
                >
                  It is the right person
                </button>
                <button name="decision" value="REJECT">
                  Refuse the request
                </button>
              </div>
            </ActionForm>
          ) : null}
          {isOpen && isMine && record.status === 'IN_PROGRESS' ? (
            <ActionForm action={decidePrivacyRequest} key="finish">
              <input type="hidden" name="id" value={record.id} />
              {erases ? (
                <p className="message warn">
                  Finishing this erases the account, its profile, contacts and
                  messages at once. It cannot be undone.
                </p>
              ) : null}
              <label>
                What was done, or why you refuse
                <textarea
                  name="reason"
                  rows={3}
                  minLength={3}
                  maxLength={2000}
                  required
                />
              </label>
              <div className="buttons">
                <button
                  className={erases ? 'bad' : 'primary'}
                  name="decision"
                  value="COMPLETE"
                >
                  {erases ? 'Erase the account for good' : 'Mark as done'}
                </button>
                <button name="decision" value="REJECT">
                  Refuse the request
                </button>
              </div>
            </ActionForm>
          ) : null}
        </div>
        <div>
          <History entries={record.history ?? []} />
        </div>
      </div>
    </>
  );
}
