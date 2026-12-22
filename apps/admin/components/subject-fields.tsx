'use client';

import { useState } from 'react';
import { Picker } from './picker';

/** A case is about one listing or one account. */
export function SubjectFields({ accounts }: { accounts: boolean }) {
  const [kind, setKind] = useState('listing');
  return (
    <>
      {accounts ? (
        <label>
          About
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="listing">A listing</option>
            <option value="account">An account</option>
          </select>
        </label>
      ) : null}
      {kind === 'listing' ? (
        <Picker
          key="listing"
          name="entityId"
          label="Listing"
          what="listing"
          required
        />
      ) : (
        <Picker
          key="account"
          name="userId"
          label="Account"
          what="account"
          required
        />
      )}
    </>
  );
}
