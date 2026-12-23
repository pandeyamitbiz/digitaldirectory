import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { BusinessFacts } from '@/components/business-facts';
import { OfficerForm } from '@/components/officer-form';
import { FactRow, History, Reference, ReviewForm } from '@/components/review';
import { saveEmergency } from '@/lib/actions';
import { api, currentAdmin } from '@/lib/api';
import { loadCategories, loadListing } from '@/lib/listing';
import type { Category, DataSource, Page } from '@/lib/types';
import { CHANNELS, date, dateTime, STATUSES, TYPES, word } from '@/lib/words';

export default async function ListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [listing, me, categories, sources] = await Promise.all([
    params.then((p) => loadListing(p.id)),
    currentAdmin(),
    loadCategories(),
    api<Page<DataSource>>('/admin/data-sources'),
  ]);
  const can = (permission: string) => me.permissions.includes(permission);
  const isEmergency =
    listing.type === 'HELPLINE' || listing.emergency !== undefined;
  const names = new Map(categories.map((c) => [c.id, c.name]));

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
            {listing.type === 'DESIGNATION' ? (
              <FactRow name="Current officer">
                {listing.details.officerName
                  ? `${listing.details.officerName}, since ${date(String(listing.details.officerSince))} (${listing.details.officerSourceName})`
                  : 'Not known'}
              </FactRow>
            ) : null}
            {listing.type === 'DEPARTMENT' ? (
              <FactRow name="Responsibilities">
                <Link href={`/responsibilities?departmentId=${listing.id}`}>
                  Show what this office answers for
                </Link>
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

          {listing.business ? (
            <BusinessFacts listing={listing} mayEdit={can('listing.edit')} />
          ) : null}

          <ReviewForm
            kind="entities"
            record={listing}
            permissions={me.permissions}
            isEmergency={isEmergency}
          />

          {listing.type === 'DESIGNATION' && can('listing.edit') ? (
            <OfficerForm listing={listing} sources={sources.items} />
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
                    {categories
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
          <History entries={listing.history} />
        </div>
      </div>
    </>
  );
}
