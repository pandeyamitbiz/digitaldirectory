import type { Metadata } from 'next';
import { SkillForm } from '@/components/skill-form';

export const metadata: Metadata = { title: 'Add a skill' };

export default function NewSkill() {
  return (
    <>
      <h1>Add a skill</h1>
      <SkillForm />
    </>
  );
}
