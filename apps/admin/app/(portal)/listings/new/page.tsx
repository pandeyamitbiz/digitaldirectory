import type { Metadata } from 'next';
import Link from 'next/link';
import { ListingForm } from '@/components/listing-form';
import { one, type SearchParams } from '@/components/table';
import { api } from '@/lib/api';
import type { Category, DataSource, EntityType, Page } from '@/lib/types';
import { TYPES } from '@/lib/words';

export const metadata: Metadata = { title: 'Add a listing' };

const CHOICES: EntityType[] = [
  'HELPLINE',
  'DEPARTMENT',
  'DESIGNATION',
  'ORGANIZATION',
];

export default async function NewListing({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const wanted = one((await searchParams).type);
  const type = CHOICES.find((t) => t === wanted);
  if (!type) {
    return (
      <>
        <h1>What do you want to add?</h1>
        <div className="buttons">
          {CHOICES.map((t) => (
            <Link key={t} className="button" href={`/listings/new?type=${t}`}>
              {TYPES[t]}
            </Link>
          ))}
        </div>
      </>
    );
  }
  const [categories, sources] = await Promise.all([
    api<Page<Category>>('/categories', { query: { kind: 'BUSINESS' } }),
    api<Page<DataSource>>('/admin/data-sources'),
  ]);
  return (
    <>
      <h1>Add: {TYPES[type]?.toLowerCase()}</h1>
      <ListingForm
        type={type}
        categories={categories.items}
        sources={sources.items}
      />
    </>
  );
}
