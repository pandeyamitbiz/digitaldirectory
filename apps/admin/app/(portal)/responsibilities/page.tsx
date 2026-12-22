import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, type SearchParams } from '@/components/table';
import { api, currentAdmin } from '@/lib/api';
import type { Page, Responsibility } from '@/lib/types';
import { date, STATUSES } from '@/lib/words';

export const metadata: Metadata = { title: 'Responsibilities' };

const STATUS_FILTER = [
  'PENDING_REVIEW',
  'PUBLISHED',
  'DRAFT',
  'SUSPENDED',
  'REMOVED',
];

export default async function Responsibilities({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = Object.fromEntries(
    ['departmentId', 'status', 'q', 'dueForReview', 'cursor'].map((k) => [
      k,
      one(params[k]),
    ]),
  );
  const [page, me] = await Promise.all([
    api<Page<Responsibility>>('/admin/responsibilities', { query }),
    currentAdmin(),
  ]);
  return (
    <>
      <div className="head">
        <h1>Responsibilities</h1>
        {me.permissions.includes('listing.edit') ? (
          <Link
            className="button primary"
            href={`/responsibilities/new${query.departmentId ? `?departmentId=${encodeURIComponent(query.departmentId)}` : ''}`}
          >
            Add a responsibility
          </Link>
        ) : null}
      </div>
      <p>
        Which office answers for which problem, and where. This is what people
        see when they ask who is responsible.
      </p>
      <form className="filters" key={JSON.stringify(query)}>
        {query.departmentId ? (
          <input type="hidden" name="departmentId" value={query.departmentId} />
        ) : null}
        <label>
          Title or office
          <input name="q" type="search" defaultValue={query.q} />
        </label>
        <label>
          Status
          <select name="status" defaultValue={query.status ?? ''}>
            <option value="">All</option>
            {STATUS_FILTER.map((s) => (
              <option key={s} value={s}>
                {STATUSES[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input
            name="dueForReview"
            type="checkbox"
            value="true"
            defaultChecked={query.dueForReview === 'true'}
          />{' '}
          Due for a new check
        </label>
        <button>Show</button>
      </form>
      {query.departmentId ? (
        <p>
          Only one office is shown.{' '}
          <Link href="/responsibilities">Show all offices</Link>
        </p>
      ) : null}
      {page.items.length ? (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Responsibility</th>
                <th>Problem</th>
                <th>Office</th>
                <th>Area</th>
                <th>Status</th>
                <th>Next check</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/responsibilities/${r.id}`}>{r.title}</Link>
                  </td>
                  <td>{r.categoryName}</td>
                  <td>{r.department.name}</td>
                  <td>{r.locationName}</td>
                  <td>
                    <span className={`status ${r.status}`}>
                      {STATUSES[r.status]}
                    </span>
                  </td>
                  <td>{r.nextReviewAt ? date(r.nextReviewAt) : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No responsibility matches.</p>
      )}
      <Pager path="/responsibilities" params={params} next={page.nextCursor} />
    </>
  );
}
