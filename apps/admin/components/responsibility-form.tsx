import { saveResponsibility } from '@/lib/actions';
import type { Category, DataSource, Option, Responsibility } from '@/lib/types';
import { ActionForm } from './action-form';
import { EscalationFields } from './escalation-fields';
import { Picker } from './picker';
import { SourceFields } from './source-fields';

interface Props {
  record?: Responsibility;
  office?: Option;
  categories: Category[];
  sources: DataSource[];
}

const option = (o: { id: string; name: string } | undefined) =>
  o && { id: o.id, label: o.name };

export function ResponsibilityForm({
  record,
  office,
  categories,
  sources,
}: Props) {
  return (
    <ActionForm action={saveResponsibility} className="wide">
      {record ? (
        <>
          <input type="hidden" name="id" value={record.id} />
          <input type="hidden" name="version" value={record.version} />
        </>
      ) : null}
      <div className="columns">
        <label>
          Kind of problem
          <select
            name="categoryId"
            defaultValue={record?.categoryId ?? ''}
            required
          >
            <option value="">Choose one</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <Picker
          name="locationId"
          label="Area it covers"
          what="place"
          start={
            record && { id: record.locationId, label: record.locationName }
          }
          required
        />
        <Picker
          name="departmentId"
          label="Office that answers for it"
          what="office"
          start={option(record?.department) ?? office}
          required
        />
        <Picker
          name="designationId"
          label="Post in that office, if known"
          what="post"
          start={option(record?.designation)}
        />
        <label>
          Title in English
          <input
            name="title"
            defaultValue={record?.title}
            minLength={2}
            maxLength={200}
            required
          />
        </label>
        <label>
          Title in Hindi
          <input
            name="titleHi"
            lang="hi"
            defaultValue={record?.titleHi}
            maxLength={200}
          />
        </label>
        <label>
          What a person should do, in English
          <textarea
            name="procedure"
            rows={4}
            defaultValue={record?.procedure}
            maxLength={2000}
          />
        </label>
        <label>
          What a person should do, in Hindi
          <textarea
            name="procedureHi"
            lang="hi"
            rows={4}
            defaultValue={record?.procedureHi}
            maxLength={2000}
          />
        </label>
        <label>
          Online complaint page
          <input
            name="complaintUrl"
            type="url"
            defaultValue={record?.complaintUrl}
            placeholder="https://"
          />
        </label>
      </div>
      <h2>If nothing happens</h2>
      <p className="hint">Posts to turn to next, in order.</p>
      <EscalationFields start={record?.escalation ?? []} />
      <h2>Where this comes from</h2>
      <p className="hint">
        Name the order, page or document. Never enter a duty from memory.
      </p>
      <SourceFields
        sources={sources}
        sourceId={record?.sourceId}
        reference={record?.sourceReference}
        required
      />
      <button className="primary">Save</button>
    </ActionForm>
  );
}
