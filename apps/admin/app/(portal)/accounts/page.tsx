import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Status, Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { Account, Page } from '@/lib/types';
import { ACCOUNT_STATUSES, date, TRUST_TIERS, only } from '@/lib/words';

export const metadata: Metadata = { title: 'Accounts' };

const CHOICES = only(
  ACCOUNT_STATUSES,
  'ACTIVE',
  'RESTRICTED',
  'SUSPENDED',
  'DELETION_PENDING',
  'DELETED',
);

export default async function Accounts({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'q', 'status', 'trustTier');
  const page = await api<Page<Account>>('/admin/users', {
    query: { ...query, cursor: one(params.cursor) },
  });
  return (
    <>
      <h1>Accounts</h1>
      <p>
        People who signed up. Phone numbers stay hidden except for the last
        digits.
      </p>
      <form className="filters" key={JSON.stringify(query)}>
        <label>
          Name
          <input name="q" type="search" defaultValue={query.q} />
        </label>
        <Choice
          label="Status"
          name="status"
          value={query.status}
          empty="All"
          words={CHOICES}
        />
        <Choice
          label="Trust level"
          name="trustTier"
          value={query.trustTier}
          empty="All"
          words={TRUST_TIERS}
        />
        <button>Show</button>
      </form>
      <Table
        head={[
          'Name',
          'Phone',
          'Trust level',
          'Status',
          'Open reports',
          'Since',
        ]}
        empty="No account matches."
      >
        {page.items.map((u) => (
          <tr key={u.id}>
            <td>
              <Link href={`/accounts/${u.id}`}>
                {u.displayName ?? 'Account without a profile'}
              </Link>
            </td>
            <td>{u.phoneMasked}</td>
            <td>{TRUST_TIERS[u.trustTier]}</td>
            <td>
              <Status code={u.status} words={ACCOUNT_STATUSES} />
            </td>
            <td>{u.openReports || null}</td>
            <td>{date(u.createdAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager path="/accounts" params={params} next={page.nextCursor} />
    </>
  );
}
