'use client';

import type { ReactNode } from 'react';
import {
  inviteAdministrator,
  resetAdministrator,
  type SetupState,
} from '@/lib/access-actions';
import { dateTime } from '@/lib/words';
import { Message, useForm } from './action-form';

/** Shows the setup code in place of the form, one time only. */
export function SetupCodeForm({
  kind,
  children,
}: {
  kind: 'invite' | 'reset';
  children: ReactNode;
}) {
  const { state, pending, onSubmit } = useForm<SetupState>(
    kind === 'invite' ? inviteAdministrator : resetAdministrator,
    {},
  );
  if (state.setup)
    return (
      <div className="message" role="status">
        <p>
          Give this setup code to {state.setup.name}, in person or by phone. It
          is shown only now.
        </p>
        <p>
          <code className="code">{state.setup.code}</code>
        </p>
        <p>
          They open <strong>/setup</strong> on this portal, enter the code and
          choose a password. It works until {dateTime(state.setup.expiresAt)}.
        </p>
      </div>
    );
  return (
    <form
      onSubmit={onSubmit}
      className={kind === 'invite' ? 'wide' : undefined}
      aria-busy={pending}
    >
      <fieldset disabled={pending}>{children}</fieldset>
      <Message state={state} />
    </form>
  );
}
