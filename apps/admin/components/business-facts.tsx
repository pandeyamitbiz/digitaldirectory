import Link from 'next/link';
import type { ListingDetail } from '@/lib/types';
import { clock, DAYS, rupees } from '@/lib/words';
import { FactRow } from './review';

/** The day that a week starts with in India's shops: Monday. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

function price({
  priceMinPaise: min,
  priceMaxPaise: max,
}: {
  priceMinPaise?: number;
  priceMaxPaise?: number;
}) {
  if (min === undefined && max === undefined) return null;
  if (max === undefined) return `, from ${rupees(min!)}`;
  if (min === undefined) return `, up to ${rupees(max)}`;
  return min === max
    ? `, ${rupees(min)}`
    : `, ${rupees(min)} to ${rupees(max)}`;
}

export function BusinessFacts({
  listing,
  mayEdit,
}: {
  listing: ListingDetail;
  mayEdit: boolean;
}) {
  const { branches, services, hours } = listing.business!;
  return (
    <>
      <div className="head">
        <h2>Branches, prices and hours</h2>
        {mayEdit ? (
          <Link href={`/listings/${listing.id}/business`}>Change</Link>
        ) : null}
      </div>
      <dl>
        <FactRow name="Branches">
          {branches.length
            ? branches.map((b) => (
                <div key={b.id}>
                  {[b.name, b.addressLine, b.locationName]
                    .filter(Boolean)
                    .join(', ')}
                </div>
              ))
            : 'None entered'}
        </FactRow>
        <FactRow name="Services">
          {services.length
            ? services.map((s) => (
                <div key={s.id}>
                  {s.name}
                  {price(s)}
                  {s.isActive ? null : ' (not offered now)'}
                </div>
              ))
            : 'None entered'}
        </FactRow>
        <FactRow name="Opening hours">
          {hours.length
            ? WEEK.map((day) => (
                <div key={day}>
                  {DAYS[day]}:{' '}
                  {hours
                    .filter((h) => h.dayOfWeek === day)
                    .map(
                      (h) =>
                        `${clock(h.opensMinute)} to ${clock(h.closesMinute)}`,
                    )
                    .join(', ') || 'closed'}
                </div>
              ))
            : 'None entered'}
        </FactRow>
      </dl>
    </>
  );
}
