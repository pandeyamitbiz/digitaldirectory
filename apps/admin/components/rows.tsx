'use client';

import { type ReactNode, useState } from 'react';

/** A list in a form that can grow and shrink. */
export function Rows<T>({
  start,
  blank,
  add,
  children,
}: {
  start: T[];
  blank: T;
  /** The text of the button that adds a row. */
  add: string;
  children: (item: T, index: number) => ReactNode;
}) {
  const [rows, setRows] = useState(() =>
    start.map((item, key) => ({ item, key })),
  );
  return (
    <>
      {rows.map((row, i) => (
        <div key={row.key} className="group">
          {children(row.item, i)}
          <button
            type="button"
            onClick={() => setRows(rows.filter((r) => r !== row))}
          >
            Remove
          </button>
        </div>
      ))}
      <p>
        <button
          type="button"
          onClick={() =>
            setRows([
              ...rows,
              { item: blank, key: Math.max(-1, ...rows.map((r) => r.key)) + 1 },
            ])
          }
        >
          {add}
        </button>
      </p>
    </>
  );
}
