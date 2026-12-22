'use client';

import { useState } from 'react';
import type { Grant, Role } from '@/lib/types';
import { dayValue } from '@/lib/words';
import { Picker } from './picker';

const start = (id: string | undefined, name: string | undefined) =>
  id ? { id, label: name ?? '' } : undefined;

/** The roles of one administrator. Each one can be kept to a place, an office or a time. */
export function GrantFields({
  roles,
  grants = [],
}: {
  roles: Role[];
  grants?: Grant[];
}) {
  const [rows, setRows] = useState(() =>
    (grants.length ? grants : [{ roleKey: '' }]).map((g: Grant, key) => ({
      ...g,
      key,
    })),
  );
  return (
    <div>
      <p className="hint">
        A role kept to a place or an office covers the listings there and
        nothing else. For cases, accounts, texts and settings, leave both empty.
      </p>
      {rows.map((g) => (
        <div key={g.key} className="group">
          <label>
            Role
            <select name="grantRole" defaultValue={g.roleKey} required>
              <option value="">Choose a role</option>
              {roles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <Picker
            name="grantPlace"
            label="Only in this place"
            hint="Empty means everywhere"
            what="place"
            start={start(g.scopeLocationId, g.scopeLocationName)}
          />
          <Picker
            name="grantOffice"
            label="Only for this office"
            hint="Empty means all"
            what="office"
            start={start(g.scopeDepartmentId, g.scopeDepartmentName)}
          />
          <label>
            Until <small>Empty means no end</small>
            <input
              name="grantUntil"
              type="date"
              defaultValue={g.expiresAt && dayValue(g.expiresAt)}
            />
          </label>
          {rows.length > 1 ? (
            <button
              type="button"
              onClick={() => setRows(rows.filter((r) => r !== g))}
            >
              Remove this role
            </button>
          ) : null}
        </div>
      ))}
      <p>
        <button
          type="button"
          onClick={() =>
            setRows([
              ...rows,
              { roleKey: '', key: Math.max(...rows.map((r) => r.key)) + 1 },
            ])
          }
        >
          Add another role
        </button>
      </p>
    </div>
  );
}
