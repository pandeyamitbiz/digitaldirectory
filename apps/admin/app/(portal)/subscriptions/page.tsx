import type { Metadata } from 'next';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Status, Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { Page, Subscription } from '@/lib/types';
import {
  ACCOUNT_STATUSES,
  date,
  INTERVALS,
  rupees,
  word,
  only,
} from '@/lib/words';

export const metadata: Metadata = { title: 'Subscriptions' };

const CHOICES = only(
  ACCOUNT_STATUSES,
  'TRIAL',
  'ACTIVE',
  'PAST_DUE',
  'CANCELLED',
  'EXPIRED',
);
const PAYMENTS: Record<string, string> = {
  CREATED: 'Started',
  AUTHORIZED: 'Approved by the bank',
  CAPTURED: 'Paid',
  FAILED: 'Failed',
  REFUNDED: 'Paid back',
};

export default async function Subscriptions({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'status');
  const page = await api<Page<Subscription>>('/admin/subscriptions', {
    query: { ...query, cursor: one(params.cursor) },
  });
  return (
    <>
      <h1>Subscriptions</h1>
      <p>The payment company changes these, so they can only be read here.</p>
      <form className="filters" key={JSON.stringify(query)}>
        <Choice
          label="Status"
          name="status"
          value={query.status}
          empty="All"
          words={CHOICES}
        />
        <button>Show</button>
      </form>
      <Table
        head={['Who', 'Plan', 'Status', 'Paid until', 'Payments']}
        empty="No subscription matches."
      >
        {page.items.map((s) => (
          <tr key={s.id}>
            <td>{s.holder}</td>
            <td>
              {s.plan.name}
              <small>
                {rupees(s.plan.pricePaise)} a {INTERVALS[s.plan.interval]}
              </small>
            </td>
            <td>
              <Status code={s.status} words={ACCOUNT_STATUSES} />
            </td>
            <td>{date(s.currentPeriodEnd)}</td>
            <td>
              {s.payments.map((p) => (
                <div key={p.id}>
                  {rupees(p.amountPaise)}, {word(PAYMENTS, p.status)}
                  <small>
                    {[p.invoiceNumber, p.paidAt && date(p.paidAt)]
                      .filter(Boolean)
                      .join(', ')}
                  </small>
                </div>
              ))}
            </td>
          </tr>
        ))}
      </Table>
      <Pager path="/subscriptions" params={params} next={page.nextCursor} />
    </>
  );
}
