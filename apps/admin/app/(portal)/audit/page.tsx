import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { api } from '@/lib/api';
import type { AuditEntry, Page } from '@/lib/types';
import { ACTIONS, dateTime, word } from '@/lib/words';

export const metadata: Metadata = { title: 'Audit log' };

const LINKS: Record<string, string> = {
  directory_entity: '/listings',
  data_import: '/imports',
  responsibility: '/responsibilities',
  admin_user: '/administrators',
  admin_role: '/roles',
  user: '/accounts',
  moderation_case: '/cases',
  verification_record: '/verifications',
  privacy_request: '/privacy',
  location: '/places',
  category: '/categories',
  skill: '/skills',
  policy_document: '/policies',
  community: '/communities',
  plan: '/plans',
};

export default async function Audit({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const { action, actorId } = pick(params, 'action', 'actorId');
  const page = await api<Page<AuditEntry>>('/admin/audit-logs', {
    query: { action, actorId, cursor: one(params.cursor) },
  });
  return (
    <>
      <h1>Audit log</h1>
      <p>
        Nobody can change or delete these entries. Opening this page is logged
        too.
      </p>
      {actorId ? (
        <p>
          Showing one administrator. <Link href="/audit">Show everyone</Link>
        </p>
      ) : null}
      <form className="filters" key={action}>
        {actorId ? (
          <input type="hidden" name="actorId" value={actorId} />
        ) : null}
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
