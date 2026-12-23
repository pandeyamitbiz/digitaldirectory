import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Status, Table } from '@/components/ui';
import { api, currentAdmin } from '@/lib/api';
import type { Consent, Page } from '@/lib/types';
import {
  ACCOUNT_STATUSES,
  CONSENT_PURPOSES,
  dateTime,
  word,
  only,
} from '@/lib/words';

export const metadata: Metadata = { title: 'Consents' };

const CHOICES = only(ACCOUNT_STATUSES, 'GRANTED', 'WITHDRAWN', 'EXPIRED');

export default async function Consents({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'status', 'purpose');
  const [page, me] = await Promise.all([
    api<Page<Consent>>('/admin/consents', {
      query: { ...query, cursor: one(params.cursor) },
    }),
    currentAdmin(),
  ]);
  return (
    <>
      <h1>Consents</h1>
      <p>
        What people agreed to, and when. Only they can give or withdraw a
        consent, so nothing can be changed here.
      </p>
      <form className="filters" key={JSON.stringify(query)}>
        <Choice
          label="Status"
          name="status"
          value={query.status}
          empty="All"
          words={CHOICES}
        />
        <Choice
          label="For what"
          name="purpose"
          value={query.purpose}
          empty="All"
          words={CONSENT_PURPOSES}
        />
        <button>Show</button>
      </form>
      <Table
        head={['For what', 'Account', 'Status', 'Given', 'Withdrawn', 'Notice']}
        empty="No consent matches."
      >
        {page.items.map((c) => (
          <tr key={c.id}>
            <td>{word(CONSENT_PURPOSES, c.purpose)}</td>
            <td>
              {c.userId && me.permissions.includes('user.view') ? (
                <Link href={`/accounts/${c.userId}`}>Open</Link>
              ) : null}
            </td>
            <td>
              <Status code={c.status} words={ACCOUNT_STATUSES} />
            </td>
            <td>{dateTime(c.grantedAt)}</td>
            <td>{c.withdrawnAt ? dateTime(c.withdrawnAt) : null}</td>
            <td>Version {c.policyVersion}</td>
          </tr>
        ))}
      </Table>
      <Pager path="/consents" params={params} next={page.nextCursor} />
    </>
  );
}
