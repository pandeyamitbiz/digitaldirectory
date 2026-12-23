import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Status, Table } from '@/components/ui';
import { api, currentAdmin } from '@/lib/api';
import type { ModerationCase, Page } from '@/lib/types';
import {
  CASE_STATUSES,
  dateTime,
  REPORT_REASONS,
  SEVERITIES,
  word,
  only,
} from '@/lib/words';

export const metadata: Metadata = { title: 'Abuse cases' };

const CHOICES = only(
  CASE_STATUSES,
  'OPEN',
  'IN_PROGRESS',
  'APPEALED',
  'ACTIONED',
  'DISMISSED',
);

export default async function Cases({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'status', 'severity');
  const [page, me] = await Promise.all([
    api<Page<ModerationCase>>('/admin/moderation/cases', {
      query: { ...query, cursor: one(params.cursor) },
    }),
    currentAdmin(),
  ]);
  return (
    <>
      <div className="head">
        <h1>Abuse cases</h1>
        <Link className="button" href="/cases/new">
          Open a case
        </Link>
      </div>
      <p>You see cases that nobody has taken, and your own.</p>
      <form className="filters" key={JSON.stringify(query)}>
        <Choice
          label="Status"
          name="status"
          value={query.status}
          empty="Still to do"
          words={CHOICES}
        />
        <Choice
          label="How serious"
          name="severity"
          value={query.severity}
          empty="All"
          words={SEVERITIES}
        />
        <button>Show</button>
      </form>
      <Table
        head={['About', 'Reported for', 'How serious', 'Status', 'Decide by']}
        empty="No case matches."
      >
        {page.items.map((c) => (
          <tr key={c.id}>
            <td>
              <Link href={`/cases/${c.id}`}>{c.subject.displayName}</Link>
              <small>
                {c.subjectKind === 'LISTING' ? 'Listing' : 'Account'}
              </small>
            </td>
            <td>
              {[
                ...new Set(
                  c.reports.map((r) => word(REPORT_REASONS, r.reason)),
                ),
              ].join(', ')}
            </td>
            <td>
              <Status code={c.severity} words={SEVERITIES} />
            </td>
            <td>
              <Status code={c.status} words={CASE_STATUSES} />
              {c.assigneeId === me.id ? <small>Yours</small> : null}
            </td>
            <td>{dateTime(c.dueAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager path="/cases" params={params} next={page.nextCursor} />
    </>
  );
}
