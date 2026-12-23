import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { FactRow, History } from '@/components/review';
import { Status } from '@/components/ui';
import { actOnCase } from '@/lib/people-actions';
import { currentAdmin } from '@/lib/api';
import { loadRecord } from '@/lib/listing';
import type { ModerationCase } from '@/lib/types';
import {
  ACCOUNT_STATUSES,
  CASE_STATUSES,
  dateTime,
  REPORT_REASONS,
  SEVERITIES,
  STATUSES,
  TYPES,
  word,
} from '@/lib/words';

export const metadata: Metadata = { title: 'Abuse case' };

export default async function CasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [record, me] = await Promise.all([
    params.then((p) => loadRecord<ModerationCase>('moderation/cases', p.id)),
    currentAdmin(),
  ]);
  const isListing = record.subjectKind === 'LISTING';
  const isPerson = !isListing || record.subjectType === 'PROFILE';
  const isOpen = ['OPEN', 'IN_PROGRESS', 'APPEALED'].includes(record.status);
  const isMine = record.assigneeId === me.id;
  const { id: subjectId, displayName } = record.subject;
  const link = isListing
    ? record.subjectType !== 'PROFILE' && `/listings/${subjectId}`
    : me.permissions.includes('user.view') && `/accounts/${subjectId}`;
  return (
    <>
      <h1>{displayName}</h1>
      <p>
        Abuse case · <Status code={record.status} words={CASE_STATUSES} />{' '}
        <Status code={record.severity} words={SEVERITIES} />
      </p>
      <div className="detail">
        <div>
          <dl>
            <FactRow name={isListing ? 'Listing' : 'Account'}>
              {link ? <Link href={link}>{displayName}</Link> : displayName}
              {record.subjectType && record.subjectType !== 'PROFILE'
                ? `, ${TYPES[record.subjectType]?.toLowerCase()}`
                : null}
            </FactRow>
            {record.subjectStatus ? (
              <FactRow name="Now">
                <Status
                  code={record.subjectStatus}
                  words={isListing ? STATUSES : ACCOUNT_STATUSES}
                />
              </FactRow>
            ) : null}
            <FactRow name="Decide by">{dateTime(record.dueAt)}</FactRow>
            <FactRow name="Handled by">
              {record.assignee ?? 'Nobody yet'}
            </FactRow>
            {record.resolution ? (
              <FactRow name="Decision">{record.resolution}</FactRow>
            ) : null}
          </dl>

          <h2>What was reported</h2>
          <ul className="history">
            {record.reports.map((r) => (
              <li key={r.id}>
                <strong>{word(REPORT_REASONS, r.reason)}</strong>
                {r.details ? <p>{r.details}</p> : null}
                {r.message ? <blockquote>{r.message}</blockquote> : null}
                <small>{dateTime(r.createdAt)}</small>
              </li>
            ))}
          </ul>

          <h2>{isOpen ? 'Decide' : 'After the decision'}</h2>
          {isOpen && !isMine ? (
            <ActionForm action={actOnCase} key="take">
              <input type="hidden" name="id" value={record.id} />
              <input type="hidden" name="reason" value="Taken from the queue" />
              <p>Take the case first, so that two people do not work on it.</p>
              <button className="primary" name="decision" value="TAKE">
                Take this case
              </button>
            </ActionForm>
          ) : (
            <ActionForm action={actOnCase} key={record.history.length}>
              <input type="hidden" name="id" value={record.id} />
              <label>
                {isOpen
                  ? 'What you found, or why'
                  : 'What the person who appeals says'}
                <textarea
                  name="reason"
                  rows={3}
                  minLength={3}
                  maxLength={500}
                  required
                />
              </label>
              {isOpen ? (
                <>
                  <label className="check">
                    <input name="notifyUser" type="checkbox" /> Leave a notice
                    in the person&apos;s account
                  </label>
                  <div className="buttons">
                    {isListing && record.subjectStatus === 'PUBLISHED' ? (
                      <button name="decision" value="HIDE_LISTING">
                        Hide the listing
                      </button>
                    ) : null}
                    {isPerson && me.permissions.includes('user.restrict') ? (
                      <>
                        <button name="decision" value="RESTRICT_USER">
                          Restrict the account
                        </button>
                        <button name="decision" value="SUSPEND_USER">
                          Suspend the account
                        </button>
                      </>
                    ) : null}
                    <button name="decision" value="RELEASE">
                      Give it back
                    </button>
                  </div>
                  <h3>Close the case</h3>
                  <div className="buttons">
                    <button className="primary" name="decision" value="RESOLVE">
                      Close, action was taken
                    </button>
                    <button name="decision" value="DISMISS">
                      Close, nothing was wrong
                    </button>
                  </div>
                </>
              ) : (
                <button name="decision" value="APPEAL">
                  Record an appeal
                </button>
              )}
            </ActionForm>
          )}
          {isOpen ? null : (
            <p className="hint">
              Someone who did not decide this case hears the appeal.
            </p>
          )}
        </div>
        <div>
          <History entries={record.history} />
        </div>
      </div>
    </>
  );
}
