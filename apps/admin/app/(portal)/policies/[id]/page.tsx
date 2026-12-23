import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DeleteForm } from '@/components/ui';
import { api } from '@/lib/api';
import type { Page, Policy } from '@/lib/types';
import { date, LANGUAGES, POLICIES, word } from '@/lib/words';

export const metadata: Metadata = { title: 'Policy' };

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { items } = await api<Page<Policy>>('/admin/policies');
  const policy = items.find((p) => p.id === id);
  if (!policy) notFound();
  return (
    <>
      <h1>{word(POLICIES, policy.key)}</h1>
      <p>
        Version {policy.version}, {LANGUAGES[policy.locale]}, in effect from{' '}
        {date(policy.effectiveAt)}
      </p>
      <div className="prose" lang={policy.locale}>
        {policy.body}
      </div>
      <DeleteForm
        record="policy"
        id={policy.id}
        blocked={
          new Date(policy.effectiveAt) <= new Date()
            ? 'This version is already in effect, so it stays on record.'
            : undefined
        }
      >
        This removes the planned version for good.
      </DeleteForm>
    </>
  );
}
