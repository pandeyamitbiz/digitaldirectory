import { saveListing } from '@/lib/actions';
import type {
  Category,
  DataSource,
  EntityType,
  ListingDetail,
  Option,
} from '@/lib/types';
import { ORGANIZATION_KINDS } from '@/lib/words';
import { ActionForm } from './action-form';
import { ChannelFields } from './channel-fields';
import { Picker } from './picker';
import { SourceFields } from './source-fields';

interface Props {
  type: EntityType;
  listing?: ListingDetail;
  department?: Option;
  categories: Category[];
  sources: DataSource[];
}

export function ListingForm({
  type,
  listing,
  department,
  categories,
  sources,
}: Props) {
  const facts = listing?.details ?? {};
  const fact = (name: string) => facts[name] as string | undefined;
  return (
    <ActionForm action={saveListing} className="wide">
      <input type="hidden" name="type" value={type} />
      {listing ? (
        <>
          <input type="hidden" name="id" value={listing.id} />
          <input type="hidden" name="version" value={listing.version} />
        </>
      ) : null}
      <div className="columns">
        <label>
          Name in English
          <input
            name="displayName"
            defaultValue={listing?.displayName}
            minLength={2}
            maxLength={200}
            required
          />
        </label>
        <label>
          Name in Hindi
          <input
            name="displayNameHi"
            lang="hi"
            defaultValue={listing?.displayNameHi}
            maxLength={200}
          />
        </label>
        <label>
          What it does, in English
          <textarea
            name="summary"
            rows={3}
            defaultValue={listing?.summary}
            maxLength={2000}
          />
        </label>
        <label>
          What it does, in Hindi
          <textarea
            name="summaryHi"
            lang="hi"
            rows={3}
            defaultValue={listing?.summaryHi}
            maxLength={2000}
          />
        </label>
        <Picker
          name="locationId"
          label="Place"
          what="place"
          start={
            listing?.locationId
              ? { id: listing.locationId, label: listing.locationName ?? '' }
              : undefined
          }
        />
        {type === 'DESIGNATION' ? (
          <Picker
            name="departmentId"
            label="Office this post belongs to"
            what="office"
            start={department}
            required
          />
        ) : null}
      </div>

      {type === 'ORGANIZATION' ? (
        <>
          <div className="columns">
            <label>
              Kind
              <select name="kind" defaultValue={fact('kind') ?? 'BUSINESS'}>
                {Object.entries(ORGANIZATION_KINDS).map(([kind, label]) => (
                  <option key={kind} value={kind}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Website
              <input
                name="website"
                type="url"
                defaultValue={fact('website')}
                placeholder="https://"
              />
            </label>
          </div>
          <label className="check">
            <input
              name="isAppointmentOnly"
              type="checkbox"
              defaultChecked={Boolean(facts.isAppointmentOnly)}
            />{' '}
            By appointment only
          </label>
          <h2>Categories</h2>
          {/* A category that is switched off is not in the list, but the listing keeps it. */}
          {listing?.categoryIds
            .filter((id) => !categories.some((c) => c.id === id))
            .map((id) => (
              <input key={id} type="hidden" name="categoryIds" value={id} />
            ))}
          <div className="checks">
            {categories.map((c) => (
              <label key={c.id} className="check">
                <input
                  name="categoryIds"
                  type="checkbox"
                  value={c.id}
                  defaultChecked={listing?.categoryIds.includes(c.id)}
                />{' '}
                {c.name}
              </label>
            ))}
          </div>
        </>
      ) : null}
      {type === 'DEPARTMENT' ? (
        <div className="columns">
          <label>
            Short name
            <input
              name="abbreviation"
              defaultValue={fact('abbreviation')}
              maxLength={30}
            />
          </label>
          <label>
            Office address
            <input
              name="officeAddress"
              defaultValue={fact('officeAddress')}
              maxLength={500}
            />
          </label>
          <label>
            How to complain, in English
            <textarea
              name="complaintProcedure"
              rows={3}
              defaultValue={fact('complaintProcedure')}
              maxLength={2000}
            />
          </label>
          <label>
            How to complain, in Hindi
            <textarea
              name="complaintProcedureHi"
              lang="hi"
              rows={3}
              defaultValue={fact('complaintProcedureHi')}
              maxLength={2000}
            />
          </label>
        </div>
      ) : null}

      <h2>Public contacts</h2>
      <p className="hint">
        Everyone sees these. Enter only official or business contacts, never a
        personal number.
      </p>
      <ChannelFields start={listing?.publicChannels ?? []} />

      <h2>Where this comes from</h2>
      <SourceFields
        sources={sources}
        sourceId={listing?.sourceId}
        reference={listing?.sourceReference}
        required={type !== 'ORGANIZATION'}
      />
      <button className="primary">Save</button>
    </ActionForm>
  );
}
