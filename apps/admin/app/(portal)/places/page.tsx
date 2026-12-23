import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Switch, Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { Page, Place } from '@/lib/types';
import { PLACE_TYPES } from '@/lib/words';

export const metadata: Metadata = { title: 'Places' };

export default async function Places({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'q', 'type', 'parentId', 'isEnabled');
  const [page, parent] = await Promise.all([
    api<Page<Place>>('/admin/locations', {
      query: { ...query, cursor: one(params.cursor) },
    }),
    query.parentId
      ? api<Place>(`/admin/locations/${encodeURIComponent(query.parentId)}`)
      : undefined,
  ]);
  return (
    <>
      <div className="head">
        <h1>{parent ? `Places in ${parent.name}` : 'Places'}</h1>
        <Link
          className="button"
          href={{
            pathname: '/places/new',
            query: parent ? { parentId: parent.id } : {},
          }}
        >
          Add a place
        </Link>
      </div>
      <p>
        {parent ? (
          <>
            <Link href={`/places/${parent.id}`}>Edit {parent.name}</Link> or{' '}
            <Link href="/places">show all places</Link>.
          </>
        ) : (
          'A place that is off cannot be chosen in the app or on the website.'
        )}
      </p>
      <form className="filters" key={JSON.stringify(query)}>
        {query.parentId ? (
          <input type="hidden" name="parentId" value={query.parentId} />
        ) : null}
        <label>
          Name
          <input name="q" type="search" defaultValue={query.q} />
        </label>
        <Choice
          label="Kind"
          name="type"
          value={query.type}
          empty="All"
          words={PLACE_TYPES}
        />
        <Choice
          label="On or off"
          name="isEnabled"
          value={query.isEnabled}
          empty="Both"
          words={{ true: 'On', false: 'Off' }}
        />
        <button>Show</button>
      </form>
      <Table
        head={['Name', 'Kind', 'Part of', 'Places inside', 'Used by', 'State']}
        empty="No place matches."
      >
        {page.items.map((l) => (
          <tr key={l.id}>
            <td>
              <Link href={`/places/${l.id}`}>{l.name}</Link>
              {l.nameHi ? <small lang="hi">{l.nameHi}</small> : null}
            </td>
            <td>{PLACE_TYPES[l.type]}</td>
            <td>{l.parentName}</td>
            <td>
              {l.children ? (
                <Link href={`/places?parentId=${l.id}`}>{l.children}</Link>
              ) : null}
            </td>
            <td>{l.uses || null}</td>
            <td>
              <Switch on={l.isEnabled} />
            </td>
          </tr>
        ))}
      </Table>
      <Pager path="/places" params={params} next={page.nextCursor} />
    </>
  );
}
