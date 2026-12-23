import { savePlan } from '@/lib/catalog-actions';
import type { Plan } from '@/lib/types';
import { ActionForm } from './action-form';
import { Check, Choice } from './ui';

export function PlanForm({ plan }: { plan?: Plan }) {
  return (
    <ActionForm action={savePlan}>
      {plan ? (
        <input type="hidden" name="id" value={plan.id} />
      ) : (
        <label>
          Key <small>Small letters and _. It never changes.</small>
          <input
            name="key"
            pattern="[a-z][a-z0-9_]{2,40}"
            title="Small letters, digits and _"
            required
          />
        </label>
      )}
      <label>
        Name
        <input
          name="name"
          defaultValue={plan?.name}
          minLength={2}
          maxLength={100}
          required
        />
      </label>
      <label>
        Price in rupees
        <input
          name="price"
          type="number"
          min={0}
          max={1000000}
          step="0.01"
          defaultValue={plan && plan.pricePaise / 100}
          required
        />
      </label>
      <Choice
        label="Paid"
        name="interval"
        words={{ MONTH: 'Every month', YEAR: 'Every year' }}
        value={plan?.interval ?? 'MONTH'}
      />
      <label>
        What it includes{' '}
        <small>One on each line. Safety is never a paid feature.</small>
        <textarea
          name="features"
          rows={5}
          defaultValue={plan?.features.join('\n')}
        />
      </label>
      <Check
        name="isActive"
        label="People can choose it"
        on={plan?.isActive ?? true}
      />
      <button className="primary">Save</button>
    </ActionForm>
  );
}
