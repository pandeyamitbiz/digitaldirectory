import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BusinessForm } from '@/components/business-form';
import { loadListing } from '@/lib/listing';

export const metadata: Metadata = { title: 'Branches, prices and hours' };

export default async function BusinessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const listing = await loadListing((await params).id);
  if (listing.type !== 'ORGANIZATION') notFound();
  return (
    <>
      <h1>Branches, prices and hours</h1>
      <p>
        For <Link href={`/listings/${listing.id}`}>{listing.displayName}</Link>.
        Enter only what the business itself says.
      </p>
      <BusinessForm key={listing.version} listing={listing} />
    </>
  );
}
