import type { Metadata } from 'next';
import Link from 'next/link';
import { Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { Roles } from '@/lib/types';

export const metadata: Metadata = { title: 'Roles' };

export default async function RolesPage() {
  const { items, permissions } = await api<Roles>('/admin/roles');
  const words = new Map(permissions.map((p) => [p.key, p.description]));
  return (
    <>
      <div className="head">
        <h1>Roles</h1>
        <Link className="button" href="/roles/new">
          Add a role
        </Link>
      </div>
      <p>
        The super administrator runs the platform, but does not read abuse
        cases, privacy requests, verifications or payments. Someone who does
        that work gets the role for it as well.
      </p>
      <Table head={['Role', 'What it may do', 'People']} empty="No role yet.">
        {items.map((r) => (
          <tr key={r.id}>
            <td>
              <Link href={`/roles/${r.id}`}>{r.name}</Link>
              {r.isBuiltIn ? null : <small>Your own role</small>}
            </td>
            <td>{r.permissions.map((p) => words.get(p) ?? p).join('. ')}.</td>
            <td>{r.holders || null}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
