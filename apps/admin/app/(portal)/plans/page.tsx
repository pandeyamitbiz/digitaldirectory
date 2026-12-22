import type { Metadata } from 'next';
import Link from 'next/link';
import { Switch, Table } from '@/components/ui';
import { api, currentAdmin } from '@/lib/api';
import type { Page, Plan } from '@/lib/types';
import { INTERVALS, rupees } from '@/lib/words';

export const metadata: Metadata = { title: 'Plans' };

export default async function Plans() {
  const [{ items }, me] = await Promise.all([
    api<Page<Plan>>('/admin/plans'),
    currentAdmin(),
  ]);
  const mayChange = me.permissions.includes('billing.edit');
  return (
    <>
      <div className="head">
        <h1>Plans</h1>
        {mayChange ? (
          <Link className="button" href="/plans/new">
            Add a plan
          </Link>
        ) : null}
      </div>
      <p>
        The price list. Nobody can pay yet: no payment company is connected.
      </p>
      <Table
        head={['Plan', 'Price', 'What it includes', 'Subscriptions', 'State']}
        empty="No plan yet."
      >
        {items.map((p) => (
          <tr key={p.id}>
            <td>
              {mayChange ? (
                <Link href={`/plans/${p.id}`}>{p.name}</Link>
              ) : (
                p.name
              )}
            </td>
            <td>
              {rupees(p.pricePaise)} a {INTERVALS[p.interval]}
            </td>
            <td>{p.features.join(', ')}</td>
            <td>{p.subscriptions}</td>
            <td>
              <Switch on={p.isActive} />
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
