import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RoleForm } from '@/components/role-form';
import { DeleteForm } from '@/components/ui';
import { api } from '@/lib/api';
import type { Roles } from '@/lib/types';

export const metadata: Metadata = { title: 'Role' };

export default async function RolePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { items, permissions } = await api<Roles>('/admin/roles');
  const role = items.find((r) => r.id === id);
  if (!role) notFound();
  return (
    <>
      <h1>{role.name}</h1>
      <p>
        {role.holders} {role.holders === 1 ? 'person has' : 'people have'} this
        role. A change works for them at once.
      </p>
      {role.isEditable ? (
        <RoleForm
          key={JSON.stringify(role)}
          role={role}
          permissions={permissions}
        />
      ) : (
        <>
          <p className="message">
            The super administrator role and your own roles cannot be changed by
            you.
          </p>
          <ul>
            {permissions
              .filter((p) => role.permissions.includes(p.key))
              .map((p) => (
                <li key={p.key}>{p.description}</li>
              ))}
          </ul>
        </>
      )}
      {role.isBuiltIn ? null : (
        <DeleteForm
          record="role"
          id={role.id}
          blocked={
            role.holders
              ? 'Take this role away from its people first.'
              : undefined
          }
        >
          This removes the role {role.name} for good.
        </DeleteForm>
      )}
    </>
  );
}
