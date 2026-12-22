import type { DataSource } from '@/lib/types';

export function SourceFields({
  sources,
  sourceId,
  reference,
  required,
}: {
  sources: DataSource[];
  sourceId?: string;
  reference?: string;
  required: boolean;
}) {
  return (
    <div className="columns">
      <label>
        Source
        <select
          name="sourceId"
          defaultValue={sourceId ?? ''}
          required={required}
        >
          <option value="">{required ? 'Choose a source' : 'No source'}</option>
          {sources
            // One that is switched off stays only where it is already used.
            .filter((s) => s.isActive || s.id === sourceId)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.publishAllowed ? '' : ' (no permission yet)'}
              </option>
            ))}
        </select>
      </label>
      <label>
        Page or document
        <input
          name="sourceReference"
          defaultValue={reference}
          maxLength={500}
          required={required}
        />
      </label>
    </div>
  );
}
