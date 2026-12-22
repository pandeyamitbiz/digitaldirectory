import { saveOfficer } from '@/lib/actions';
import type { DataSource, ListingDetail } from '@/lib/types';
import { ActionForm } from './action-form';
import { SourceFields } from './source-fields';

export function OfficerForm({
  listing,
  sources,
}: {
  listing: ListingDetail;
  sources: DataSource[];
}) {
  return (
    <details>
      <summary>
        <h2 style={{ display: 'inline-block' }}>Change the current officer</h2>
      </summary>
      <p>
        Enter only a name that the office itself publishes. Saving takes this
        post out of the public directory until a second person publishes it.
      </p>
      <ActionForm action={saveOfficer} key={listing.version}>
        <input type="hidden" name="id" value={listing.id} />
        <input type="hidden" name="version" value={listing.version} />
        <label>
          Officer&apos;s name <small>Not needed when the post is vacant</small>
          <input name="officerName" maxLength={120} />
        </label>
        <label>
          Since
          <input name="startsOn" type="date" required />
        </label>
        <SourceFields sources={sources} sourceId={listing.sourceId} required />
        <div className="buttons">
          <button name="decision" value="ASSIGN">
            Save the officer
          </button>
          <button name="decision" value="VACANT">
            The post is vacant
          </button>
        </div>
      </ActionForm>
    </details>
  );
}
