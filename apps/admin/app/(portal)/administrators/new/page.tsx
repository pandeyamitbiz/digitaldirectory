import type { Metadata } from 'next';
import Link from 'next/link';
import { GrantFields } from '@/components/grant-fields';
import { SetupCodeForm } from '@/components/setup-code-form';
import { api } from '@/lib/api';
import type { Roles } from '@/lib/types';

export const metadata: Metadata = { title: 'Invite an administrator' };

export default async function Invite() {
  const { items } = await api<Roles>('/admin/roles');
  return (
    <>
      <h1>Invite an administrator</h1>
      <p>
        No email is sent. You get a setup code and pass it on yourself.{' '}
        <Link href="/roles">See what each role may do</Link>.
      </p>
      <SetupCodeForm kind="invite">
        <div className="columns">
          <label>
            Name
            <input name="fullName" minLength={2} maxLength={200} required />
          </label>
          <label>
            Email
            <input name="email" type="email" maxLength={200} required />
          </label>
        </div>
        <h2>Roles</h2>
        <GrantFields roles={items} />
        <button className="primary">Make the setup code</button>
      </SetupCodeForm>
    </>
  );
}
