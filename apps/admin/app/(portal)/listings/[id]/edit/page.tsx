import type { Metadata } from 'next';
import Link from 'next/link';
import { ListingForm } from '@/components/listing-form';
import { api } from '@/lib/api';
import { loadListing } from '@/lib/listing';
import type { Category, DataSource, Listing, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'Edit listing' };

export default async function EditListing({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const listing = await loadListing((await params).id);
  const officeId = listing.details.departmentId as string | undefined;
  const [categories, sources, office] = await Promise.all([
    api<Page<Category>>('/categories', { query: { kind: 'BUSINESS' } }),
    api<Page<DataSource>>('/admin/data-sources'),
    officeId ? api<Listing>(`/admin/entities/${officeId}`) : undefined,
  ]);
  return (
    <>
      <h1>Edit {listing.displayName}</h1>
      {listing.status === 'PUBLISHED' &&
      (listing.type !== 'ORGANIZATION' || listing.emergency) ? (
        <p className="message warn">
          Saving takes this out of the public directory until a second person
          publishes it again.
        </p>
      ) : null}
      <ListingForm
        type={listing.type}
        listing={listing}
        department={office && { id: office.id, label: office.displayName }}
        categories={categories.items}
        sources={sources.items}
      />
      <p>
        <Link href={`/listings/${listing.id}`}>Leave without saving</Link>
      </p>
    </>
  );
}
