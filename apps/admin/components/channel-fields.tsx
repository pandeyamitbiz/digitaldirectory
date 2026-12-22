'use client';

import { useState } from 'react';
import type { Channel } from '@/lib/types';
import { CHANNELS } from '@/lib/words';

export function ChannelFields({ start }: { start: Channel[] }) {
  const [rows, setRows] = useState(() =>
    [...start, ...(start.length ? [] : [{ kind: 'PHONE', value: '' }])].map(
      (c, key) => ({ ...c, key }),
    ),
  );
  return (
    <div className="channels">
      {rows.map((c, i) => (
        <div key={c.key} className="row">
          <select
            name="channelKind"
            defaultValue={c.kind}
            aria-label={`Contact ${i + 1}: kind`}
          >
            {Object.entries(CHANNELS).map(([kind, label]) => (
              <option key={kind} value={kind}>
                {label}
              </option>
            ))}
          </select>
          <input
            name="channelValue"
            defaultValue={c.value}
            aria-label={`Contact ${i + 1}: number or address`}
            placeholder="Number or address"
          />
          <input
            name="channelLabel"
            defaultValue={c.label}
            aria-label={`Contact ${i + 1}: label`}
            placeholder="Label, such as Office"
            maxLength={80}
          />
          <button
            type="button"
            onClick={() => setRows(rows.filter((r) => r !== c))}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          setRows([
            ...rows,
            {
              kind: 'PHONE',
              value: '',
              key: Math.max(0, ...rows.map((r) => r.key)) + 1,
            },
          ])
        }
      >
        Add a contact
      </button>
    </div>
  );
}
