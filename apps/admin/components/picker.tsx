'use client';

import { useEffect, useId, useState } from 'react';
import { findOptions } from '@/lib/actions';
import type { Option } from '@/lib/types';

/** Type two letters, then choose. The form gets the id of the choice. */
export function Picker({
  name,
  label,
  what,
  start,
  required,
}: {
  name: string;
  label: string;
  what: 'place' | 'office' | 'post';
  start?: Option;
  required?: boolean;
}) {
  const [text, setText] = useState(start?.label ?? '');
  const [options, setOptions] = useState<Option[]>(start ? [start] : []);
  const list = useId();
  const chosen = options.find((o) => o.label === text);

  useEffect(() => {
    if (chosen || text.trim().length < 2) return;
    let current = true;
    const timer = setTimeout(async () => {
      const found = await findOptions(what, text);
      if (current) setOptions(found);
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, what, chosen]);

  return (
    <label>
      {label}
      <input
        value={text}
        list={list}
        autoComplete="off"
        required={required}
        onChange={(e) => setText(e.target.value)}
        ref={(input) =>
          input?.setCustomValidity(
            text && !chosen ? 'Choose one from the list' : '',
          )
        }
      />
      <datalist id={list}>
        {options.map((o) => (
          <option key={o.id} value={o.label} />
        ))}
      </datalist>
      <input type="hidden" name={name} value={chosen?.id ?? ''} />
    </label>
  );
}
