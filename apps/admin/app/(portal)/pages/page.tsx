import type { Metadata } from 'next';
import Link from 'next/link';
import { one, Pager, type SearchParams } from '@/components/table';
import { Switch, Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { HelpPage, Page } from '@/lib/types';
import { dateTime, LANGUAGES } from '@/lib/words';

export const metadata: Metadata = { title: 'Help pages' };

export default async function HelpPages({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const page = await api<Page<HelpPage>>('/admin/content', {
    query: { cursor: one(params.cursor) },
  });
  return (
    <>
      <div className="head">
        <h1>Help pages</h1>
        <Link className="button" href="/pages/edit">
          Add a page
        </Link>
      </div>
      <p>The website and the app do not show these pages yet.</p>
      <Table
        head={['Title', 'Language', 'Link name', 'State', 'Changed']}
        empty="No page yet."
      >
        {page.items.map((p) => (
          <tr key={p.slug + p.locale}>
            <td>
              <Link
                href={{
                  pathname: '/pages/edit',
                  query: { slug: p.slug, locale: p.locale },
                }}
              >
                {p.title}
              </Link>
            </td>
            <td>{LANGUAGES[p.locale]}</td>
            <td>{p.slug}</td>
            <td>
              <Switch on={p.isPublished} yes="Ready" no="Draft" />
            </td>
            <td>{dateTime(p.updatedAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager path="/pages" params={params} next={page.nextCursor} />
    </>
  );
}
