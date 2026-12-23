import type { Metadata } from 'next';
import { ResponsibilityForm } from '@/components/responsibility-form';
import { one, type SearchParams } from '@/components/table';
import { api } from '@/lib/api';
import { loadListing } from '@/lib/listing';
import type { Category, DataSource, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'Add a responsibility' };

export default async function NewResponsibility({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const officeId = one((await searchParams).departmentId);
  const [categories, sources, office] = await Promise.all([
    api<Page<Category>>('/categories', { query: { kind: 'RESPONSIBILITY' } }),
    api<Page<DataSource>>('/admin/data-sources'),
    officeId ? loadListing(officeId) : undefined,
  ]);
  return (
    <>
      <h1>Add a responsibility</h1>
      <ResponsibilityForm
        office={office && { id: office.id, label: office.displayName }}
        categories={categories.items}
        sources={sources.items}
      />
    </>
  );
}
