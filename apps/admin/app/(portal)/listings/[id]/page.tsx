import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { reviewListing, saveEmergency } from '@/lib/actions';
import { api, currentAdmin } from '@/lib/api';
import { loadListing } from '@/lib/listing';
import type { Category, Page } from '@/lib/types';
import {
  ACTIONS,
  BLOCKS,
  CHANNELS,
  dateTime,
  STATUSES,
  TYPES,
  word,
} from '@/lib/words';

/** Links only to web pages: the reference is typed by people and may be any text. */
const Reference = ({ text }: { text: string }) =>
  /^https?:\/\//.test(text) ? (
    <a href={text} rel="noreferrer" target="_blank">
      {text}
    </a>
  ) : (
    text
  );

export default async function ListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [listing, me, categories] = await Promise.all([
    params.then((p) => loadListing(p.id)),
    currentAdmin(),
    api<Page<Category>>('/categories'),
  ]);
  const can = (permission: string) => me.permissions.includes(permission);
  const isEmergency =
    listing.type === 'HELPLINE' || listing.emergency !== undefined;
  const names = new Map(categories.items.map((c) => [c.id, c.name]));
  const mayPublish = can(isEmergency ? 'emergency.approve' : 'listing.publish');
  const mayCheck = can('listing.edit') || can('listing.publish');

  return (
    <>
      <div className="head">
        <h1>{listing.displayName}</h1>
        {can('listing.edit') ? (
          <Link className="button" href={`/listings/${listing.id}/edit`}>
            Edit
          </Link>
        ) : null}
      </div>
      <p>
        {TYPES[listing.type]} ·{' '}
        <span className={`status ${listing.status}`}>
          {STATUSES[listing.status]}
        </span>
      </p>

      <div className="detail">
        <div>
          <dl>
            {listing.publicChannels.map((c, i) => (
              <FactRow key={i} name={CHANNELS[c.kind] ?? c.kind}>
                <strong>{c.value}</strong>{' '}
                {c.label ? <small>{c.label}</small> : null}
              </FactRow>
            ))}
            {listing.displayNameHi ? (
              <FactRow name="Name in Hindi">{listing.displayNameHi}</FactRow>
            ) : null}
            {listing.summary ? (
              <FactRow name="What it does">{listing.summary}</FactRow>
            ) : null}
            {listing.summaryHi ? (
              <FactRow name="In Hindi">{listing.summaryHi}</FactRow>
            ) : null}
            {listing.categoryIds.length ? (
              <FactRow name="Categories">
                {listing.categoryIds.map((id) => names.get(id)).join(', ')}
              </FactRow>
            ) : null}
            {listing.emergency ? (
              <FactRow name="Emergency category">
                {names.get(listing.emergency.categoryId)}
              </FactRow>
            ) : null}
            {listing.locationName ? (
              <FactRow name="Place">{listing.locationName}</FactRow>
            ) : null}
            <FactRow name="Source">{listing.sourceName ?? 'None'}</FactRow>
            {listing.sourceReference ? (
              <FactRow name="Source page">
                <Reference text={listing.sourceReference} />
              </FactRow>
            ) : null}
            {listing.lastVerifiedAt ? (
              <FactRow name="Last checked">
                {dateTime(listing.lastVerifiedAt)}
              </FactRow>
            ) : null}
            {listing.nextReviewAt ? (
              <FactRow name="Check again by">
                {dateTime(listing.nextReviewAt)}
              </FactRow>
            ) : null}
            {listing.importPayload?.flags.length ? (
              <FactRow name="Notes from import">
                {listing.importPayload.flags.map((f) => word({}, f)).join(', ')}
              </FactRow>
            ) : null}
          </dl>

          {mayCheck ? (
            <>
              <h2>Review</h2>
              {isEmergency ? (
                <p>
                  Call every number and compare it with the source page before
                  you check or publish. People rely on it in an emergency.
                </p>
              ) : null}
              {listing.status !== 'PUBLISHED' &&
              mayPublish &&
              listing.publishBlocks.length ? (
                <div className="message warn">
                  <p>You cannot publish this yet:</p>
                  <ul>
                    {listing.publishBlocks.map((b) => (
                      <li key={b}>{word(BLOCKS, b)}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <ActionForm action={reviewListing} key={listing.version}>
                <input type="hidden" name="id" value={listing.id} />
                <input type="hidden" name="version" value={listing.version} />
                <input
                  type="hidden"
                  name="emergency"
                  value={String(isEmergency)}
                />
                <label>
                  What you checked, or why
                  <input
                    name="reason"
                    minLength={3}
                    maxLength={500}
                    required
                    placeholder="Called the number and reached the control room"
                  />
                </label>
                <div className="buttons">
                  {listing.status !== 'PUBLISHED' && mayPublish ? (
                    <button
                      className="primary"
                      name="decision"
                      value="PUBLISH"
                      disabled={listing.publishBlocks.length > 0}
                    >
                      Publish
                    </button>
                  ) : null}
                  <button name="decision" value="CHECK">
                    I checked the details
                  </button>
                  {can('listing.publish') ? (
                    <>
                      {listing.status === 'PENDING_REVIEW' ? (
                        <button name="decision" value="RETURN">
                          Return for changes
                        </button>
                      ) : null}
                      {listing.status === 'PUBLISHED' ? (
                        <button name="decision" value="SUSPEND">
                          Suspend
                        </button>
                      ) : null}
                      {listing.status === 'REMOVED' ? null : (
                        <button name="decision" value="REMOVE">
                          Remove
                        </button>
                      )}
                    </>
                  ) : null}
                </div>
              </ActionForm>
            </>
          ) : null}

          {can('emergency.edit') &&
          (isEmergency || listing.type === 'ORGANIZATION') ? (
            <details open={listing.type === 'HELPLINE' && !listing.emergency}>
              <summary>
                <h2 style={{ display: 'inline-block' }}>Emergency details</h2>
              </summary>
              {isEmergency ? null : (
                <p>
                  Saving this makes the listing an emergency contact. It then
                  needs two people.
                </p>
              )}
              <ActionForm action={saveEmergency} key={listing.version}>
                <input type="hidden" name="id" value={listing.id} />
                <input type="hidden" name="version" value={listing.version} />
                <label>
                  Category
                  <select
                    name="categoryId"
                    defaultValue={listing.emergency?.categoryId ?? ''}
                    required
                  >
                    <option value="">Choose a category</option>
                    {categories.items
                      .filter((c) => c.kind === 'EMERGENCY')
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Run by
                  <select
                    name="serviceClass"
                    defaultValue={listing.emergency?.serviceClass ?? 'OFFICIAL'}
                  >
                    <option value="OFFICIAL">
                      Government or an official body
                    </option>
                    <option value="COMMERCIAL">A private provider</option>
                  </select>
                </label>
                <label>
                  Order in the list <small>Lower comes first</small>
                  <input
                    name="sortOrder"
                    type="number"
                    min={0}
                    max={1000}
                    defaultValue={listing.emergency?.sortOrder ?? 100}
                    required
                  />
                </label>
                <label className="check">
                  <input
                    name="isNational"
                    type="checkbox"
                    defaultChecked={listing.emergency?.isNational}
                  />{' '}
                  Works everywhere in India
                </label>
                <label className="check">
                  <input
                    name="is24x7"
                    type="checkbox"
                    defaultChecked={listing.emergency?.is24x7}
                  />{' '}
                  Answers day and night
                </label>
                <button>Save emergency details</button>
              </ActionForm>
            </details>
          ) : null}
        </div>

        <div>
          <h2 style={{ marginTop: 0 }}>History</h2>
          <ul className="history">
            {listing.history.map((h, i) => (
              <li key={i}>
                {word(ACTIONS, h.action)} by {h.actorName ?? 'the system'}
                {h.reason ? <>: {h.reason}</> : null}
                <small>{dateTime(h.createdAt)}</small>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

const FactRow = ({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) => (
  <>
    <dt>{name}</dt>
    <dd>{children}</dd>
  </>
);
