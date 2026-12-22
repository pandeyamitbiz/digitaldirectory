import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlanForm } from '@/components/plan-form';
import { DeleteForm } from '@/components/ui';
import { api } from '@/lib/api';
import type { Page, Plan } from '@/lib/types';

export const metadata: Metadata = { title: 'Plan' };

export default async function PlanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { items } = await api<Page<Plan>>('/admin/plans');
  const plan = items.find((p) => p.id === id);
  if (!plan) notFound();
  return (
    <>
      <h1>{plan.name}</h1>
      {plan.subscriptions ? (
        <p>
          {plan.subscriptions} subscriptions use this price, so the price cannot
          change. For a new price, add a new plan and switch this one off.
        </p>
      ) : null}
      <PlanForm plan={plan} />
      <DeleteForm
        record="plan"
        id={plan.id}
        blocked={
          plan.subscriptions
            ? 'This plan has subscriptions. Switch it off instead.'
            : undefined
        }
      >
        This removes {plan.name} for good.
      </DeleteForm>
    </>
  );
}
