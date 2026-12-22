import type { ReactNode } from 'react';
import { removeRecord } from '@/lib/catalog-actions';
import { STATUSES, word } from '@/lib/words';
import { ActionForm } from './action-form';

export const Status = ({
  code,
  words = STATUSES,
}: {
  code: string;
  words?: Record<string, string>;
}) => <span className={`status ${code}`}>{word(words, code)}</span>;

/** On or off, for records that are switched rather than reviewed. */
export const Switch = ({
  on,
  yes = 'On',
  no = 'Off',
}: {
  on: boolean;
  yes?: string;
  no?: string;
}) => (
  <span className={`status ${on ? 'ACTIVE' : 'OFF'}`}>{on ? yes : no}</span>
);

/** A drop-down made from a table of words. */
export function Choice({
  label,
  name,
  words,
  value,
  empty,
  required,
}: {
  label: string;
  name: string;
  words: Record<string, string>;
  value?: string;
  /** The first line, for no choice. */
  empty?: string;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value ?? ''} required={required}>
        {empty === undefined ? null : <option value="">{empty}</option>}
        {Object.entries(words).map(([code, words]) => (
          <option key={code} value={code}>
            {words}
          </option>
        ))}
      </select>
    </label>
  );
}

export const Check = ({
  name,
  label,
  on,
  value,
}: {
  name: string;
  label: string;
  on?: boolean;
  value?: string;
}) => (
  <label className="check">
    <input name={name} type="checkbox" defaultChecked={on} value={value} />{' '}
    {label}
  </label>
);

export function Table({
  head,
  empty,
  children,
}: {
  head: string[];
  /** Shown when there are no rows. */
  empty: string;
  children: ReactNode[];
}) {
  if (!children.length) return <p className="empty">{empty}</p>;
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Opens to a second, deliberate press, because a delete cannot be undone. */
export function DeleteForm({
  record,
  id,
  locale,
  blocked,
  children,
}: {
  record: string;
  id: string;
  locale?: string;
  /** Why it cannot be deleted now. */
  blocked?: string;
  children: ReactNode;
}) {
  return (
    <details className="danger">
      <summary>Delete</summary>
      {blocked ? (
        <p>{blocked}</p>
      ) : (
        <ActionForm action={removeRecord}>
          <input type="hidden" name="record" value={record} />
          <input type="hidden" name="id" value={id} />
          {locale ? <input type="hidden" name="locale" value={locale} /> : null}
          <p>{children}</p>
          <button className="bad">Delete for good</button>
        </ActionForm>
      )}
    </details>
  );
}

/** Other words people search for, one on each line. */
export function AliasFields({
  aliases = [],
}: {
  aliases?: { term: string; locale: string }[];
}) {
  const of = (locale: string) =>
    aliases
      .filter((a) => a.locale === locale)
      .map((a) => a.term)
      .join('\n');
  return (
    <div className="columns">
      <label>
        Other words for it, in English <small>One on each line</small>
        <textarea name="aliases-en" rows={4} defaultValue={of('en')} />
      </label>
      <label>
        Other words for it, in Hindi <small>One on each line</small>
        <textarea
          name="aliases-hi"
          lang="hi"
          rows={4}
          defaultValue={of('hi')}
        />
      </label>
    </div>
  );
}
