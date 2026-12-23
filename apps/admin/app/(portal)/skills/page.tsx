import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Switch, Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { Page, Skill } from '@/lib/types';

export const metadata: Metadata = { title: 'Skills' };

export default async function Skills({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'q', 'isActive');
  const page = await api<Page<Skill>>('/admin/skills', {
    query: { ...query, cursor: one(params.cursor) },
  });
  return (
    <>
      <div className="head">
        <h1>Skills</h1>
        <Link className="button" href="/skills/new">
          Add a skill
        </Link>
      </div>
      <p>What professionals can say they do.</p>
      <form className="filters" key={JSON.stringify(query)}>
        <label>
          Name
          <input name="q" type="search" defaultValue={query.q} />
        </label>
        <Choice
          label="On or off"
          name="isActive"
          value={query.isActive}
          empty="Both"
          words={{ true: 'On', false: 'Off' }}
        />
        <button>Show</button>
      </form>
      <Table
        head={['Name', 'Category', 'Other words', 'Used by', 'State']}
        empty="No skill matches."
      >
        {page.items.map((k) => (
          <tr key={k.id}>
            <td>
              <Link href={`/skills/${k.id}`}>{k.name}</Link>
              {k.nameHi ? <small lang="hi">{k.nameHi}</small> : null}
            </td>
            <td>{k.categoryName}</td>
            <td>{k.aliases.map((a) => a.term).join(', ')}</td>
            <td>{k.uses || null}</td>
            <td>
              <Switch on={k.isActive} />
            </td>
          </tr>
        ))}
      </Table>
      <Pager path="/skills" params={params} next={page.nextCursor} />
    </>
  );
}
