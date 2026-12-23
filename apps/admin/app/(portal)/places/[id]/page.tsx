import type { Metadata } from 'next';
import Link from 'next/link';
import { PlaceForm } from '@/components/place-form';
import { DeleteForm } from '@/components/ui';
import { loadRecord } from '@/lib/listing';
import type { Place } from '@/lib/types';
import { PLACE_TYPES } from '@/lib/words';

export const metadata: Metadata = { title: 'Place' };

export default async function PlacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const place = await loadRecord<Place>('locations', (await params).id);
  const inUse = place.children + place.uses > 0;
  return (
    <>
      <h1>{place.name}</h1>
      <p>
        {PLACE_TYPES[place.type]}
        {place.parentName ? ` in ${place.parentName}` : null}.{' '}
        <Link href={`/places?parentId=${place.id}`}>
          {place.children} places inside
        </Link>
        , used by {place.uses} records.
      </p>
      <PlaceForm
        key={JSON.stringify(place)}
        place={place}
        parent={
          place.parentId
            ? { id: place.parentId, label: place.parentName ?? '' }
            : undefined
        }
      />
      <DeleteForm
        record="place"
        id={place.id}
        blocked={
          inUse
            ? 'Other records use this place. Switch it off instead.'
            : undefined
        }
      >
        This removes {place.name} for good.
      </DeleteForm>
    </>
  );
}
