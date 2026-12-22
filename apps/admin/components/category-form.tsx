import { saveCategory } from '@/lib/catalog-actions';
import type { CategoryDetail } from '@/lib/types';
import { CATEGORY_KINDS } from '@/lib/words';
import { ActionForm } from './action-form';
import { AliasFields, Check, Choice } from './ui';

export function CategoryForm({
  kind,
  category,
  siblings,
}: {
  kind: string;
  category?: CategoryDetail;
  siblings: CategoryDetail[];
}) {
  const parents = siblings.filter((c) => c.id !== category?.id && !c.parentId);
  return (
    <ActionForm action={saveCategory} className="wide">
      {category ? <input type="hidden" name="id" value={category.id} /> : null}
      <input type="hidden" name="kind" value={kind} />
      <p>For: {CATEGORY_KINDS[kind]}</p>
      <div className="columns">
        <label>
          Name in English
          <input
            name="name"
            defaultValue={category?.name}
            maxLength={200}
            required
          />
        </label>
        <label>
          Name in Hindi
          <input
            name="nameHi"
            lang="hi"
            defaultValue={category?.nameHi}
            maxLength={200}
          />
        </label>
        <label>
          Short name for links <small>Small letters and hyphens</small>
          <input
            name="slug"
            defaultValue={category?.slug}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title="Small letters, digits and -"
            required
          />
        </label>
        <Choice
          label="Part of"
          name="parentId"
          value={category?.parentId}
          empty="Nothing, it stands alone"
          words={Object.fromEntries(parents.map((c) => [c.id, c.name]))}
        />
        <label>
          Order in lists <small>Lower comes first</small>
          <input
            name="sortOrder"
            type="number"
            min={0}
            max={10000}
            defaultValue={category?.sortOrder ?? 100}
            required
          />
        </label>
        <label>
          Icon name in the app
          <input name="icon" defaultValue={category?.icon} maxLength={60} />
        </label>
      </div>
      <AliasFields aliases={category?.aliases} />
      <Check
        name="isActive"
        label="People can see and choose it"
        on={category?.isActive ?? true}
      />
      <button className="primary">Save</button>
    </ActionForm>
  );
}
