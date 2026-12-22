import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { GrantFields } from '@/components/grant-fields';
import { FactRow } from '@/components/review';
import { SetupCodeForm } from '@/components/setup-code-form';
import { Status } from '@/components/ui';
import { saveAdministrator, switchAdministrator } from '@/lib/access-actions';
import { api, currentAdmin } from '@/lib/api';
import { loadRecord } from '@/lib/listing';
import type { Administrator, Roles } from '@/lib/types';
import { ACCOUNT_STATUSES, dateTime } from '@/lib/words';

export const metadata: Metadata = { title: 'Administrator' };

export default async function AdministratorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [person, me, roles] = await Promise.all([
    params.then((p) => loadRecord<Administrator>('admins', p.id)),
    currentAdmin(),
    api<Roles>('/admin/roles'),
  ]);
  return (
    <>
      <h1>{person.fullName}</h1>
      <p>
        Administrator · <Status code={person.status} words={ACCOUNT_STATUSES} />
      </p>
      <dl>
        <FactRow name="Email">{person.email}</FactRow>
        <FactRow name="Last sign-in">
          {person.lastLoginAt ? dateTime(person.lastLoginAt) : 'Never'}
        </FactRow>
        {me.permissions.includes('audit.view') ? (
          <FactRow name="What they did">
            <Link href={`/audit?actorId=${person.id}`}>Open the audit log</Link>
          </FactRow>
        ) : null}
      </dl>
      {person.id === me.id ? (
        <p className="message">
          This is you. Someone else must change your name, your roles or your
          access.
        </p>
      ) : (
        <>
          <h2>Name and roles</h2>
          <ActionForm
            action={saveAdministrator}
            className="wide"
            key={JSON.stringify(person.roles) + person.fullName}
          >
            <input type="hidden" name="id" value={person.id} />
            <div className="columns">
              <label>
                Name
                <input
                  name="fullName"
                  defaultValue={person.fullName}
                  minLength={2}
                  maxLength={200}
                  required
                />
              </label>
            </div>
            <GrantFields roles={roles.items} grants={person.roles} />
            <button className="primary">Save</button>
          </ActionForm>

          <h2>New setup code</h2>
          <p>
            For a lost phone or password, or a code that ran out. The old
            password stops working at once.
          </p>
          <SetupCodeForm kind="reset">
            <input type="hidden" name="id" value={person.id} />
            <button>Make a new setup code</button>
          </SetupCodeForm>

          <h2>Access</h2>
          <p>
            {person.status === 'DISABLED'
              ? 'This person cannot sign in.'
              : 'Switching off signs this person out at once. What they did stays on record.'}
          </p>
          <ActionForm action={switchAdministrator} key={person.status}>
            <input type="hidden" name="id" value={person.id} />
            {person.status === 'DISABLED' ? (
              <button name="decision" value="ACTIVE">
                Switch on again
              </button>
            ) : (
              <button className="bad" name="decision" value="DISABLED">
                Switch off
              </button>
            )}
          </ActionForm>
        </>
      )}
    </>
  );
}
