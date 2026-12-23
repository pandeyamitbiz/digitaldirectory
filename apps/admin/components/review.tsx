import type { ReactNode } from 'react';
import { reviewRecord } from '@/lib/actions';
import type { HistoryEntry, ListingDetail } from '@/lib/types';
import { ACTIONS, BLOCKS, dateTime, word } from '@/lib/words';
import { ActionForm } from './action-form';

interface Props {
  kind: 'entities' | 'responsibilities';
  record: Pick<ListingDetail, 'id' | 'version' | 'status' | 'publishBlocks'>;
  permissions: string[];
  isEmergency?: boolean;
}

/** Check, publish, return, suspend or remove. The server applies the two-person rule again. */
export function ReviewForm({
  kind,
  record,
  permissions,
  isEmergency = false,
}: Props) {
  const decides = permissions.includes('listing.publish');
  const offersPublish =
    record.status !== 'PUBLISHED' &&
    permissions.includes(isEmergency ? 'emergency.approve' : 'listing.publish');
  if (!decides && !permissions.includes('listing.edit')) return null;
  return (
    <>
      <h2>Review</h2>
      {isEmergency ? (
        <p>
          Call every number and compare it with the source page before you check
          or publish. People rely on it in an emergency.
        </p>
      ) : null}
      {offersPublish && record.publishBlocks.length ? (
        <div className="message warn">
          <p>You cannot publish this yet:</p>
          <ul>
            {record.publishBlocks.map((b) => (
              <li key={b}>{word(BLOCKS, b)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <ActionForm action={reviewRecord} key={record.version}>
        <input type="hidden" name="id" value={record.id} />
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="version" value={record.version} />
        <input type="hidden" name="emergency" value={String(isEmergency)} />
        <label>
          What you checked, or why
          <input
            name="reason"
            minLength={3}
            maxLength={500}
            required
            placeholder={
              isEmergency
                ? 'Called the number and reached the control room'
                : 'Compared every line with the source page'
            }
          />
        </label>
        <div className="buttons">
          {offersPublish ? (
            <button
              className="primary"
              name="decision"
              value="PUBLISH"
              disabled={record.publishBlocks.length > 0}
            >
              Publish
            </button>
          ) : null}
          <button name="decision" value="CHECK">
            I checked the details
          </button>
          {decides && record.status === 'PENDING_REVIEW' ? (
            <button name="decision" value="RETURN">
              Return for changes
            </button>
          ) : null}
          {decides && record.status === 'PUBLISHED' ? (
            <button name="decision" value="SUSPEND">
              Suspend
            </button>
          ) : null}
          {decides && record.status !== 'REMOVED' ? (
            <button name="decision" value="REMOVE">
              Remove
            </button>
          ) : null}
        </div>
      </ActionForm>
    </>
  );
}

export function History({ entries }: { entries: HistoryEntry[] }) {
  return (
    <>
      <h2 style={{ marginTop: 0 }}>History</h2>
      {entries.length ? null : (
        <p className="hint">Nobody has done anything yet.</p>
      )}
      <ul className="history">
        {entries.map((h, i) => (
          <li key={i}>
            {word(ACTIONS, h.action)} by {h.actorName ?? 'the system'}
            {h.reason ? <>: {h.reason}</> : null}
            <small>{dateTime(h.createdAt)}</small>
          </li>
        ))}
      </ul>
    </>
  );
}

export const FactRow = ({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) => (
  <>
    <dt>{name}</dt>
    <dd>{children}</dd>
  </>
);

/** Links only to web pages: the reference is typed by people and may be any text. */
export const Reference = ({ text }: { text: string }) =>
  /^https?:\/\//.test(text) ? (
    <a href={text} rel="noreferrer" target="_blank">
      {text}
    </a>
  ) : (
    text
  );
