import type { Metadata } from 'next';
import { CategoryForm } from '@/components/category-form';
import { pick, type SearchParams } from '@/components/table';
import { api } from '@/lib/api';
import type { CategoryDetail, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'Add a category' };

export default async function NewCategory({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { kind = 'BUSINESS' } = pick(await searchParams, 'kind');
  const { items } = await api<Page<CategoryDetail>>('/admin/categories', {
    query: { kind },
  });
  return (
    <>
      <h1>Add a category</h1>
      <CategoryForm kind={kind} siblings={items} />
    </>
  );
}
