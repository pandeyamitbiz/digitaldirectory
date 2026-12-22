import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Status, Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { Page, Verification } from '@/lib/types';
import {
  CASE_STATUSES,
  date,
  VERIFICATION_TYPES,
  word,
  only,
} from '@/lib/words';

export const metadata: Metadata = { title: 'Verifications' };

const CHOICES = only(
  CASE_STATUSES,
  'SUBMITTED',
  'IN_REVIEW',
  'VERIFIED',
  'REJECTED',
  'REVOKED',
  'EXPIRED',
);

export default async function Verifications({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'status', 'type');
  const page = await api<Page<Verification>>('/admin/verifications', {
    query: { ...query, cursor: one(params.cursor) },
  });
  return (
    <>
      <div className="head">
        <h1>Verifications</h1>
        <Link className="button" href="/verifications/new">
          Start a verification
        </Link>
      </div>
      <p>A badge says exactly what was checked, how, and until when.</p>
      <form className="filters" key={JSON.stringify(query)}>
        <Choice
          label="Status"
          name="status"
          value={query.status}
          empty="Still to do"
          words={CHOICES}
        />
        <Choice
          label="Kind"
          name="type"
          value={query.type}
          empty="All"
          words={VERIFICATION_TYPES}
        />
        <button>Show</button>
      </form>
      <Table
        head={['Who', 'What is checked', 'Kind', 'Status', 'Asked on']}
        empty="No verification matches."
      >
        {page.items.map((v) => (
          <tr key={v.id}>
            <td>
              <Link href={`/verifications/${v.id}`}>
                {v.subject.displayName}
              </Link>
            </td>
            <td>{v.scope}</td>
            <td>{word(VERIFICATION_TYPES, v.type)}</td>
            <td>
              <Status code={v.status} words={CASE_STATUSES} />
              {v.expiresAt ? <small>Until {date(v.expiresAt)}</small> : null}
            </td>
            <td>{date(v.submittedAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager path="/verifications" params={params} next={page.nextCursor} />
    </>
  );
}
