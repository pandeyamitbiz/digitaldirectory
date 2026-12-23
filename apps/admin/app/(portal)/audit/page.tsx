import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, type SearchParams } from '@/components/table';
import { api } from '@/lib/api';
import type { AuditEntry, Page } from '@/lib/types';
import { ACTIONS, dateTime, word } from '@/lib/words';

export const metadata: Metadata = { title: 'Audit log' };

const LINKS: Record<string, string> = {
  directory_entity: '/listings',
  data_import: '/imports',
  responsibility: '/responsibilities',
};

export default async function Audit({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const action = one(params.action);
  const page = await api<Page<AuditEntry>>('/admin/audit-logs', {
    query: { action, cursor: one(params.cursor) },
  });
  return (
    <>
      <h1>Audit log</h1>
      <p>
        Nobody can change or delete these entries. Opening this page is logged
        too.
      </p>
      <form className="filters" key={action}>
        <label>
          Action
          <select name="action" defaultValue={action ?? ''}>
            <option value="">All</option>
            {Object.entries(ACTIONS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button>Show</button>
      </form>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>What</th>
              <th>Reason</th>
              <th>Record</th>
            </tr>
          </thead>
          <tbody>
            {page.items.map((e) => (
              <tr key={e.id}>
                <td>{dateTime(e.createdAt)}</td>
                <td>{e.actorName ?? 'System'}</td>
                <td>{word(ACTIONS, e.action)}</td>
                <td>{e.reason}</td>
                <td>
                  {e.objectId && LINKS[e.objectType] ? (
                    <Link href={`${LINKS[e.objectType]}/${e.objectId}`}>
                      Open
                    </Link>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager path="/audit" params={params} next={page.nextCursor} />
    </>
  );
}
