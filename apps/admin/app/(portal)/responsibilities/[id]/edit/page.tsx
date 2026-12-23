import type { Metadata } from 'next';
import Link from 'next/link';
import { ResponsibilityForm } from '@/components/responsibility-form';
import { api } from '@/lib/api';
import { loadResponsibility } from '@/lib/listing';
import type { Category, DataSource, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'Edit responsibility' };

export default async function EditResponsibility({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [record, categories, sources] = await Promise.all([
    params.then((p) => loadResponsibility(p.id)),
    api<Page<Category>>('/categories', { query: { kind: 'RESPONSIBILITY' } }),
    api<Page<DataSource>>('/admin/data-sources'),
  ]);
  return (
    <>
      <h1>Edit {record.title}</h1>
      {record.status === 'PUBLISHED' ? (
        <p className="message warn">
          Saving takes this out of the public directory until a second person
          publishes it again.
        </p>
      ) : null}
      <ResponsibilityForm
        record={record}
        categories={categories.items}
        sources={sources.items}
      />
      <p>
        <Link href={`/responsibilities/${record.id}`}>
          Leave without saving
        </Link>
      </p>
    </>
  );
}
