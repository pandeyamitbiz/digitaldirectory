import type { Metadata } from 'next';
import Link from 'next/link';
import { Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { Page, Policy } from '@/lib/types';
import { date, LANGUAGES, POLICIES, word } from '@/lib/words';

export const metadata: Metadata = { title: 'Policies' };

export default async function Policies() {
  const { items } = await api<Page<Policy>>('/admin/policies');
  const now = new Date().toISOString();
  return (
    <>
      <div className="head">
        <h1>Policies</h1>
        <Link className="button" href="/policies/new">
          Add a version
        </Link>
      </div>
      <p>
        People agree to the exact words, so a text is never changed. A change is
        a new version.
      </p>
      <Table
        head={['Policy', 'Version', 'Language', 'In effect from', 'State']}
        empty="No policy yet."
      >
        {items.map((p) => {
          // The newest one that has started is the one in effect.
          const current = items.find(
            (o) =>
              o.key === p.key && o.locale === p.locale && o.effectiveAt <= now,
          );
          const state =
            p.effectiveAt > now
              ? 'Planned'
              : current === p
                ? 'In effect'
                : 'Old';
          return (
            <tr key={p.id}>
              <td>
                <Link href={`/policies/${p.id}`}>{word(POLICIES, p.key)}</Link>
              </td>
              <td>{p.version}</td>
              <td>{LANGUAGES[p.locale]}</td>
              <td>{date(p.effectiveAt)}</td>
              <td>
                <span
                  className={`status ${state === 'In effect' ? 'ACTIVE' : 'OFF'}`}
                >
                  {state}
                </span>
              </td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
