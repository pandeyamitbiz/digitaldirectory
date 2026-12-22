import { savePlace } from '@/lib/catalog-actions';
import type { Option, Place } from '@/lib/types';
import { PLACE_TYPES } from '@/lib/words';
import { ActionForm } from './action-form';
import { Picker } from './picker';
import { Check, Choice } from './ui';

export function PlaceForm({
  place,
  parent,
}: {
  place?: Place;
  parent?: Option;
}) {
  return (
    <ActionForm action={savePlace} className="wide">
      {place ? <input type="hidden" name="id" value={place.id} /> : null}
      <div className="columns">
        <label>
          Name in English
          <input
            name="name"
            defaultValue={place?.name}
            maxLength={200}
            required
          />
        </label>
        <label>
          Name in Hindi
          <input
            name="nameHi"
            lang="hi"
            defaultValue={place?.nameHi}
            maxLength={200}
          />
        </label>
        <Choice
          label="Kind"
          name="type"
          words={PLACE_TYPES}
          value={place?.type}
          empty="Choose one"
          required
        />
        <Picker
          name="parentId"
          label="Part of"
          hint="Empty only for a country"
          what="anyplace"
          start={parent}
        />
        <label>
          Government code (LGD)
          <input
            name="lgdCode"
            inputMode="numeric"
            pattern="\d{1,10}"
            defaultValue={place?.lgdCode}
          />
        </label>
        <label>
          PIN code
          <input
            name="pincode"
            inputMode="numeric"
            pattern="\d{6}"
            defaultValue={place?.pincode}
          />
        </label>
      </div>
      <Check
        name="isEnabled"
        label="People can choose this place"
        on={place?.isEnabled}
      />
      <button className="primary">Save</button>
    </ActionForm>
  );
}
