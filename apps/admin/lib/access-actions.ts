'use server';

import { revalidatePath } from 'next/cache';
import { api } from './api';
import { attempt, type FormState, id, save, saveAndOpen, text } from './form';
import type { Role } from './types';

export interface SetupState extends FormState {
  setup?: { name: string; code: string; expiresAt: string };
}
interface SetupCode {
  admin: { fullName: string };
  setupCode: string;
  setupExpiresAt: string;
}

function grants(form: FormData) {
  const column = (name: string) => form.getAll(name).map(String);
  const places = column('grantPlace');
  const offices = column('grantOffice');
  const days = column('grantUntil');
  return column('grantRole').flatMap((roleKey, i) =>
    roleKey
      ? [
          {
            roleKey,
            scopeLocationId: places[i] || undefined,
            scopeDepartmentId: offices[i] || undefined,
            expiresAt: days[i] ? `${days[i]}T23:59:59+05:30` : undefined,
          },
        ]
      : [],
  );
}

/** The setup code is shown once, on the page that asked for it. */
const withCode = (work: () => Promise<SetupCode>) =>
  attempt<SetupState>(async () => {
    const made = await work();
    revalidatePath('/', 'layout');
    return {
      setup: {
        name: made.admin.fullName,
        code: made.setupCode,
        expiresAt: made.setupExpiresAt,
      },
    };
  });

export async function inviteAdministrator(
  _: SetupState,
  form: FormData,
): Promise<SetupState> {
  return withCode(() =>
    api<SetupCode>('/admin/admins', {
      method: 'POST',
      body: {
        email: text(form, 'email'),
        fullName: text(form, 'fullName'),
        roles: grants(form),
      },
    }),
  );
}

export async function resetAdministrator(
  _: SetupState,
  form: FormData,
): Promise<SetupState> {
  return withCode(() =>
    api<SetupCode>(`/admin/admins/${id(form)}/reset`, { method: 'POST' }),
  );
}

export async function saveAdministrator(_: FormState, form: FormData) {
  return save(() =>
    api(`/admin/admins/${id(form)}`, {
      method: 'PATCH',
      body: { fullName: text(form, 'fullName'), roles: grants(form) },
    }),
  );
}

export async function switchAdministrator(_: FormState, form: FormData) {
  return save(
    () =>
      api(`/admin/admins/${id(form)}`, {
        method: 'PATCH',
        body: { status: text(form, 'decision') },
      }),
    'Done.',
  );
}

export async function saveRole(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    const body = {
      name: text(form, 'name'),
      permissions: form.getAll('permissions'),
    };
    await (text(form, 'id')
      ? api<Role>(`/admin/roles/${id(form)}`, { method: 'PUT', body })
      : api<Role>('/admin/roles', {
          method: 'POST',
          body: { key: text(form, 'key'), ...body },
        }));
    return '/roles';
  });
}
