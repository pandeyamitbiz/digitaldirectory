import { saveSkill } from '@/lib/catalog-actions';
import { api } from '@/lib/api';
import type { CategoryDetail, Page, Skill } from '@/lib/types';
import { ActionForm } from './action-form';
import { AliasFields, Check, Choice } from './ui';

export async function SkillForm({ skill }: { skill?: Skill }) {
  const { items } = await api<Page<CategoryDetail>>('/admin/categories', {
    query: { kind: 'PROFESSIONAL' },
  });
  return (
    <ActionForm action={saveSkill} className="wide">
      {skill ? <input type="hidden" name="id" value={skill.id} /> : null}
      <div className="columns">
        <label>
          Name in English
          <input
            name="name"
            defaultValue={skill?.name}
            maxLength={200}
            required
          />
        </label>
        <label>
          Name in Hindi
          <input
            name="nameHi"
            lang="hi"
            defaultValue={skill?.nameHi}
            maxLength={200}
          />
        </label>
        <label>
          Short name for links <small>Small letters and hyphens</small>
          <input
            name="slug"
            defaultValue={skill?.slug}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title="Small letters, digits and -"
            required
          />
        </label>
        <Choice
          label="Category"
          name="categoryId"
          value={skill?.categoryId}
          empty="None"
          words={Object.fromEntries(items.map((c) => [c.id, c.name]))}
        />
      </div>
      <AliasFields aliases={skill?.aliases} />
      <Check
        name="isActive"
        label="People can choose it"
        on={skill?.isActive ?? true}
      />
      <button className="primary">Save</button>
    </ActionForm>
  );
}
