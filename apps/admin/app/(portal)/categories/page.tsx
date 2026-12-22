import type { Metadata } from 'next';
import Link from 'next/link';
import { pick, type SearchParams } from '@/components/table';
import { Choice, Switch, Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { CategoryDetail, Page } from '@/lib/types';
import { CATEGORY_KINDS } from '@/lib/words';

export const metadata: Metadata = { title: 'Categories' };

export default async function Categories({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { kind = 'BUSINESS' } = pick(await searchParams, 'kind');
  const { items } = await api<Page<CategoryDetail>>('/admin/categories', {
    query: { kind },
  });
  const names = new Map(items.map((c) => [c.id, c.name]));
  return (
    <>
      <div className="head">
        <h1>Categories</h1>
        <Link className="button" href={`/categories/new?kind=${kind}`}>
          Add a category
        </Link>
      </div>
      <form className="filters" key={kind}>
        <Choice label="For" name="kind" value={kind} words={CATEGORY_KINDS} />
        <button>Show</button>
      </form>
      <Table
        head={['Name', 'Part of', 'Other words', 'Order', 'Used by', 'State']}
        empty="No category here yet."
      >
        {items.map((c) => (
          <tr key={c.id}>
            <td>
              <Link href={`/categories/${c.id}`}>{c.name}</Link>
              {c.nameHi ? <small lang="hi">{c.nameHi}</small> : null}
            </td>
            <td>{c.parentId ? names.get(c.parentId) : null}</td>
            <td>{c.aliases.map((a) => a.term).join(', ')}</td>
            <td>{c.sortOrder}</td>
            <td>{c.uses || null}</td>
            <td>
              <Switch on={c.isActive} />
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
