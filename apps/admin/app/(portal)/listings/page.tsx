import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, type SearchParams } from '@/components/table';
import { api, currentAdmin } from '@/lib/api';
import type { Listing, Page } from '@/lib/types';
import { date, STATUSES, TYPES } from '@/lib/words';

export const metadata: Metadata = { title: 'Listings' };

const TYPE_FILTER = ['HELPLINE', 'DEPARTMENT', 'DESIGNATION', 'ORGANIZATION'];
const STATUS_FILTER = [
  'PENDING_REVIEW',
  'PUBLISHED',
  'DRAFT',
  'SUSPENDED',
  'REMOVED',
];

export default async function Listings({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = Object.fromEntries(
    ['type', 'status', 'q', 'dueForReview', 'cursor'].map((k) => [
      k,
      one(params[k]),
    ]),
  );
  const [page, me] = await Promise.all([
    api<Page<Listing>>('/admin/entities', { query }),
    currentAdmin(),
  ]);
  return (
    <>
      <div className="head">
        <h1>Listings</h1>
        {me.permissions.includes('listing.edit') ? (
          <Link className="button primary" href="/listings/new">
            Add a listing
          </Link>
        ) : null}
      </div>
      <form className="filters" key={JSON.stringify(query)}>
        <label>
          Name or number
          <input name="q" type="search" defaultValue={query.q} />
        </label>
        <label>
          Type
          <select name="type" defaultValue={query.type ?? ''}>
            <option value="">All</option>
            {TYPE_FILTER.map((t) => (
              <option key={t} value={t}>
                {TYPES[t]}
              </option>
            ))}
          </select>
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
      {page.items.length ? (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Contact</th>
                <th>Place</th>
                <th>Status</th>
                <th>Next check</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map((l) => (
                <tr key={l.id}>
                  <td>
                    <Link href={`/listings/${l.id}`}>{l.displayName}</Link>
                  </td>
                  <td>{TYPES[l.type]}</td>
                  <td>{l.publicChannels[0]?.value}</td>
                  <td>{l.locationName}</td>
                  <td>
                    <span className={`status ${l.status}`}>
                      {STATUSES[l.status]}
                    </span>
                  </td>
                  <td>{l.nextReviewAt ? date(l.nextReviewAt) : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No listing matches.</p>
      )}
      <Pager path="/listings" params={params} next={page.nextCursor} />
    </>
  );
}
