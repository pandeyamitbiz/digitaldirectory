import type { Metadata } from 'next';
import { ActionForm } from '@/components/action-form';
import { Picker } from '@/components/picker';
import { SkillForm } from '@/components/skill-form';
import { DeleteForm } from '@/components/ui';
import { mergeSkill } from '@/lib/catalog-actions';
import { loadRecord } from '@/lib/listing';
import type { Skill } from '@/lib/types';

export const metadata: Metadata = { title: 'Skill' };

export default async function SkillPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const skill = await loadRecord<Skill>('skills', (await params).id);
  return (
    <>
      <h1>{skill.name}</h1>
      <SkillForm key={JSON.stringify(skill)} skill={skill} />
      <h2>Merge with another skill</h2>
      <p>
        Everyone who has {skill.name} gets the other skill instead, and this one
        disappears. Its names stay as other words people can search for.
      </p>
      <ActionForm action={mergeSkill}>
        <input type="hidden" name="id" value={skill.id} />
        <Picker name="intoId" label="Skill to keep" what="skill" required />
        <button>Merge into it</button>
      </ActionForm>
      <DeleteForm
        record="skill"
        id={skill.id}
        blocked={
          skill.uses
            ? 'People use this skill. Merge it or switch it off instead.'
            : undefined
        }
      >
        This removes {skill.name} for good.
      </DeleteForm>
    </>
  );
}
