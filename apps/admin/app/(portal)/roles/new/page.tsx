import type { Metadata } from 'next';
import { RoleForm } from '@/components/role-form';
import { api } from '@/lib/api';
import type { Roles } from '@/lib/types';

export const metadata: Metadata = { title: 'Add a role' };

export default async function NewRole() {
  const { permissions } = await api<Roles>('/admin/roles');
  return (
    <>
      <h1>Add a role</h1>
      <RoleForm permissions={permissions} />
    </>
  );
}
