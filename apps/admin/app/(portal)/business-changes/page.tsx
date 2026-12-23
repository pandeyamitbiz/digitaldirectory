import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { one, Pager, type SearchParams } from '@/components/table';
import { Table } from '@/components/ui';
import { api } from '@/lib/api';
import { loadCategories } from '@/lib/listing';
import { decideBusinessChange } from '@/lib/people-actions';
import type { BusinessChange, Page, ReviewedFields } from '@/lib/types';
import { dateTime } from '@/lib/words';

export const metadata: Metadata = { title: 'Changes by owners' };

const FIELDS: [keyof ReviewedFields, string][] = [
  ['name', 'Name'],
  ['nameHi', 'Name in Hindi'],
  ['categoryIds', 'Categories'],
  ['publicPhone', 'Phone'],
  ['publicEmail', 'Email'],
  ['website', 'Website'],
];

export default async function BusinessChanges({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const [page, categories] = await Promise.all([
    api<Page<BusinessChange>>('/admin/business-changes', {
      query: { cursor: one(params.cursor) },
    }),
    loadCategories('BUSINESS'),
  ]);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const show = (fields: ReviewedFields, key: keyof ReviewedFields) => {
    const value = fields[key];
    const text = Array.isArray(value)
      ? value.map((id) => names.get(id) ?? 'Unknown category').join(', ')
      : value;
    return text || 'None';
  };
  return (
    <>
      <h1>Changes by owners</h1>
      <p>
        Owners changed these public listings. People see the old version until
        you approve. Call the old number before you approve a new one.
      </p>
      <Table
        head={['Business', 'Now', 'Asked for', 'Changed on', 'Decision']}
        empty="No change is waiting."
      >
        {page.items.map((c) => {
          const changed = FIELDS.filter(([key]) => c.change[key] !== undefined);
          const list = (fields: ReviewedFields) => (
            <dl>
              {changed.map(([key, name]) => (
                <div key={key}>
                  <dt>{name}</dt>
                  <dd>{show(fields, key)}</dd>
                </div>
              ))}
            </dl>
          );
          return (
            <tr key={`${c.id} ${c.changedAt}`}>
              <td>
                <Link href={`/listings/${c.id}`}>{c.displayName}</Link>
              </td>
              <td>{list(c.current)}</td>
              <td>{list(c.change)}</td>
              <td>{dateTime(c.changedAt)}</td>
              <td>
                <ActionForm action={decideBusinessChange}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="changedAt" value={c.changedAt} />
                  <label>
                    How you checked, or why not
                    <input
                      name="reason"
                      minLength={3}
                      maxLength={500}
                      required
                    />
                  </label>
                  <div className="buttons">
                    <button className="primary" name="decision" value="APPROVE">
                      Approve
                    </button>
                    <button name="decision" value="REJECT">
                      Refuse
                    </button>
                  </div>
                </ActionForm>
              </td>
            </tr>
          );
        })}
      </Table>
      <Pager path="/business-changes" params={params} next={page.nextCursor} />
    </>
  );
}
