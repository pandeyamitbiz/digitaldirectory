import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Status, Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { Community, Page } from '@/lib/types';
import { COMMUNITY_KINDS, COMMUNITY_STATUSES, word } from '@/lib/words';

export const metadata: Metadata = { title: 'Communities' };

export default async function Communities({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'q', 'status');
  const page = await api<Page<Community>>('/admin/communities', {
    query: { ...query, cursor: one(params.cursor) },
  });
  return (
    <>
      <div className="head">
        <h1>Communities</h1>
        <Link className="button" href="/communities/new">
          Add a community
        </Link>
      </div>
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
          words={COMMUNITY_STATUSES}
        />
        <button>Show</button>
      </form>
      <Table
        head={['Name', 'Kind', 'Place', 'Run by', 'Members', 'Status']}
        empty="No community matches."
      >
        {page.items.map((c) => (
          <tr key={c.id}>
            <td>
              <Link href={`/communities/${c.id}`}>{c.name}</Link>
            </td>
            <td>{word(COMMUNITY_KINDS, c.kind)}</td>
            <td>{c.locationName}</td>
            <td>{c.ownerName}</td>
            <td>{c.memberCount}</td>
            <td>
              <Status code={c.status} words={COMMUNITY_STATUSES} />
            </td>
          </tr>
        ))}
      </Table>
      <Pager path="/communities" params={params} next={page.nextCursor} />
    </>
  );
}
