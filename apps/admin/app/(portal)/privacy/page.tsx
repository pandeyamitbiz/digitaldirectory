import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Status, Table } from '@/components/ui';
import { api, currentAdmin } from '@/lib/api';
import type { Page, PrivacyRequest } from '@/lib/types';
import { CASE_STATUSES, date, PRIVACY_TYPES, word, only } from '@/lib/words';

export const metadata: Metadata = { title: 'Privacy requests' };

const CHOICES = only(
  CASE_STATUSES,
  'RECEIVED',
  'IDENTITY_CHECK',
  'IN_PROGRESS',
  'COMPLETED',
  'REJECTED',
);

export default async function PrivacyRequests({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'status', 'type');
  const [page, me] = await Promise.all([
    api<Page<PrivacyRequest>>('/admin/privacy-requests', {
      query: { ...query, cursor: one(params.cursor) },
    }),
    currentAdmin(),
  ]);
  return (
    <>
      <div className="head">
        <h1>Privacy requests</h1>
        <Link className="button" href="/privacy/new">
          Enter a request
        </Link>
      </div>
      <form className="filters" key={JSON.stringify(query)}>
        <Choice
          label="Status"
          name="status"
          value={query.status}
          empty="Still to do"
          words={CHOICES}
        />
        <Choice
          label="What they want"
          name="type"
          value={query.type}
          empty="All"
          words={PRIVACY_TYPES}
        />
        <button>Show</button>
      </form>
      <Table
        head={['What they want', 'From', 'Status', 'Handled by', 'Answer by']}
        empty="No request matches."
      >
        {page.items.map((r) => (
          <tr key={r.id}>
            <td>
              <Link href={`/privacy/${r.id}`}>
                {word(PRIVACY_TYPES, r.type)}
              </Link>
            </td>
            <td>{r.userName ?? (r.userId ? 'An account' : 'No account')}</td>
            <td>
              <Status code={r.status} words={CASE_STATUSES} />
            </td>
            <td>{r.assigneeId === me.id ? 'You' : r.assignee}</td>
            <td>{date(r.dueAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager path="/privacy" params={params} next={page.nextCursor} />
    </>
  );
}
