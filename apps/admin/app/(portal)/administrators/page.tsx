import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Status, Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { Administrator, Page } from '@/lib/types';
import { ACCOUNT_STATUSES, date, dateTime } from '@/lib/words';

export const metadata: Metadata = { title: 'Administrators' };

export default async function Administrators({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'q');
  const page = await api<Page<Administrator>>('/admin/admins', {
    query: { ...query, cursor: one(params.cursor) },
  });
  return (
    <>
      <div className="head">
        <h1>Administrators</h1>
        <Link className="button primary" href="/administrators/new">
          Invite someone
        </Link>
      </div>
      <p>
        Official records and emergency numbers need two people, so at least two
        must be here.
      </p>
      <form className="filters" key={query.q}>
        <label>
          Name or email
          <input name="q" type="search" defaultValue={query.q} />
        </label>
        <button>Show</button>
      </form>
      <Table
        head={['Name', 'Roles', 'Last sign-in', 'Status']}
        empty="No administrator matches."
      >
        {page.items.map((a) => (
          <tr key={a.id}>
            <td>
              <Link href={`/administrators/${a.id}`}>{a.fullName}</Link>
              <small>{a.email}</small>
            </td>
            <td>
              {a.roles.map((r, i) => (
                <div key={i}>
                  {r.roleName}
                  <small>
                    {[
                      r.scopeLocationName && `only ${r.scopeLocationName}`,
                      r.scopeDepartmentName && `only ${r.scopeDepartmentName}`,
                      r.expiresAt && `until ${date(r.expiresAt)}`,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </small>
                </div>
              ))}
            </td>
            <td>{a.lastLoginAt ? dateTime(a.lastLoginAt) : 'Never'}</td>
            <td>
              <Status code={a.status} words={ACCOUNT_STATUSES} />
            </td>
          </tr>
        ))}
      </Table>
      <Pager path="/administrators" params={params} next={page.nextCursor} />
    </>
  );
}
