import type { Metadata } from 'next';
import { PlaceForm } from '@/components/place-form';
import { one, type SearchParams } from '@/components/table';
import { loadRecord } from '@/lib/listing';
import type { Place } from '@/lib/types';

export const metadata: Metadata = { title: 'Add a place' };

export default async function NewPlace({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const parentId = one((await searchParams).parentId);
  const parent = parentId
    ? await loadRecord<Place>('locations', parentId)
    : undefined;
  return (
    <>
      <h1>Add a place</h1>
      <PlaceForm parent={parent && { id: parent.id, label: parent.name }} />
    </>
  );
}
