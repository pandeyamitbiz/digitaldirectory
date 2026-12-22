import { saveCommunity } from '@/lib/catalog-actions';
import type { Community } from '@/lib/types';
import { COMMUNITY_KINDS, COMMUNITY_STATUSES } from '@/lib/words';
import { ActionForm } from './action-form';
import { Picker } from './picker';
import { Choice } from './ui';

export function CommunityForm({ community }: { community?: Community }) {
  return (
    <ActionForm action={saveCommunity} className="wide">
      {community ? (
        <input type="hidden" name="id" value={community.id} />
      ) : null}
      <div className="columns">
        <label>
          Name
          <input
            name="name"
            defaultValue={community?.name}
            minLength={2}
            maxLength={200}
            required
          />
        </label>
        <Choice
          label="Kind"
          name="kind"
          words={COMMUNITY_KINDS}
          value={community?.kind ?? 'HOUSING_SOCIETY'}
        />
        <Picker
          name="ownerId"
          label="Account that runs it"
          what="account"
          start={
            community && { id: community.ownerId, label: community.ownerName }
          }
          required
        />
        <Picker
          name="locationId"
          label="Place"
          what="place"
          start={
            community?.locationId
              ? {
                  id: community.locationId,
                  label: community.locationName ?? '',
                }
              : undefined
          }
        />
        <Choice
          label="Status"
          name="status"
          words={COMMUNITY_STATUSES}
          value={community?.status ?? 'DRAFT'}
        />
      </div>
      <label>
        What it is about
        <textarea
          name="description"
          rows={4}
          defaultValue={community?.description}
          maxLength={2000}
        />
      </label>
      <button className="primary">Save</button>
    </ActionForm>
  );
}
