'use client';

import { saveBusiness } from '@/lib/actions';
import type { Business, ListingDetail } from '@/lib/types';
import { clock, DAYS } from '@/lib/words';
import { ActionForm } from './action-form';
import { Picker } from './picker';
import { Rows } from './rows';

type Branch = Partial<Business['branches'][number]>;
type Service = Partial<Business['services'][number]>;
type Hours = Partial<Business['hours'][number]>;

const inRupees = (paise: number | undefined) =>
  paise === undefined ? undefined : paise / 100;

/** Branches, prices and opening hours of a business. */
export function BusinessForm({ listing }: { listing: ListingDetail }) {
  const { branches, services, hours } = listing.business ?? {
    branches: [],
    services: [],
    hours: [],
  };
  return (
    <ActionForm action={saveBusiness} className="wide">
      <input type="hidden" name="id" value={listing.id} />
      <input type="hidden" name="version" value={listing.version} />

      <h2>Branches</h2>
      <Rows<Branch> start={branches} blank={{}} add="Add a branch">
        {(b) => (
          <>
            <input type="hidden" name="branchId" value={b.id ?? ''} />
            <label>
              Name
              <input
                name="branchName"
                defaultValue={b.name}
                maxLength={200}
                required
              />
            </label>
            <Picker
              name="branchPlace"
              label="Place"
              what="place"
              start={
                b.locationId
                  ? { id: b.locationId, label: b.locationName ?? '' }
                  : undefined
              }
              required
            />
            <label>
              Address
              <input
                name="branchAddress"
                defaultValue={b.addressLine}
                maxLength={500}
              />
            </label>
          </>
        )}
      </Rows>

      <h2>Services and prices</h2>
      <Rows<Service>
        start={services}
        blank={{ isActive: true }}
        add="Add a service"
      >
        {(s) => (
          <>
            <input type="hidden" name="serviceId" value={s.id ?? ''} />
            <label>
              Name in English
              <input
                name="serviceName"
                defaultValue={s.name}
                maxLength={200}
                required
              />
            </label>
            <label>
              Name in Hindi
              <input
                name="serviceNameHi"
                lang="hi"
                defaultValue={s.nameHi}
                maxLength={200}
              />
            </label>
            <label>
              Lowest price, ₹
              <input
                name="priceMin"
                type="number"
                min={0}
                step="0.01"
                defaultValue={inRupees(s.priceMinPaise)}
              />
            </label>
            <label>
              Highest price, ₹
              <input
                name="priceMax"
                type="number"
                min={0}
                step="0.01"
                defaultValue={inRupees(s.priceMaxPaise)}
              />
            </label>
            <label>
              Offered now
              <select
                name="serviceState"
                defaultValue={s.isActive ? 'on' : 'off'}
              >
                <option value="on">Yes</option>
                <option value="off">No</option>
              </select>
            </label>
          </>
        )}
      </Rows>

      <h2>Opening hours</h2>
      <p className="hint">
        Leave out a day when it is closed. Add a day twice for a midday break.
      </p>
      <Rows<Hours>
        start={hours}
        blank={{ dayOfWeek: 1, opensMinute: 540, closesMinute: 1080 }}
        add="Add opening hours"
      >
        {(h) => (
          <>
            <label>
              Day
              <select name="day" defaultValue={h.dayOfWeek}>
                {DAYS.map((day, i) => (
                  <option key={day} value={i}>
                    {day}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Opens
              <input
                name="opens"
                type="time"
                defaultValue={clock(h.opensMinute ?? 0)}
                required
              />
            </label>
            <label>
              Closes
              <input
                name="closes"
                type="time"
                defaultValue={clock(h.closesMinute ?? 0)}
                required
              />
            </label>
          </>
        )}
      </Rows>
      <button className="primary">Save</button>
    </ActionForm>
  );
}
