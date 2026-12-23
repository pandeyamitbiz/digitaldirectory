import type { Metadata } from 'next';
import { PlanForm } from '@/components/plan-form';

export const metadata: Metadata = { title: 'Add a plan' };

export default function NewPlan() {
  return (
    <>
      <h1>Add a plan</h1>
      <PlanForm />
    </>
  );
}
