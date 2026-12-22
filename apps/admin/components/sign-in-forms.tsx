'use client';

import { confirmCode, setUp, signIn, type SignInState } from '@/lib/actions';
import { Message, useForm } from './action-form';

export function SignInForm() {
  const { state, pending, onSubmit } = useForm<SignInState>(signIn, {});
  if (state.step === 'code') return <CodeForm start={state} />;
  return (
    <form onSubmit={onSubmit}>
      <fieldset disabled={pending}>
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            autoFocus
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <button className="primary">Continue</button>
      </fieldset>
      <Message state={state} />
    </form>
  );
}

export function SetupForm() {
  const { state, pending, onSubmit } = useForm<SignInState>(setUp, {});
  if (state.step === 'code') return <CodeForm start={state} />;
  return (
    <form onSubmit={onSubmit}>
      <fieldset disabled={pending}>
        <label>
          Setup code
          <input name="setupCode" autoComplete="off" required autoFocus />
        </label>
        <label>
          New password <small>At least 12 characters</small>
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </label>
        <label>
          Repeat the password
          <input
            name="repeat"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </label>
        <button className="primary">Continue</button>
      </fieldset>
      <Message state={state} />
    </form>
  );
}

function CodeForm({ start }: { start: SignInState }) {
  const { state, pending, onSubmit } = useForm<SignInState>(confirmCode, start);
  return (
    <form onSubmit={onSubmit}>
      {state.qr ? (
        <div>
          <p>
            Scan this with an authenticator app, such as Google Authenticator.
            It is shown only now.
          </p>
          {/* A data URL made on the server; there is nothing for next/image to optimize. */}
          <img
            src={state.qr}
            width={220}
            height={220}
            alt="QR code for the authenticator app"
          />
          <p>
            Or type this key into the app: <code>{state.secret}</code>
          </p>
        </div>
      ) : null}
      <fieldset disabled={pending}>
        <label>
          6-digit code from your authenticator app
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            required
            autoFocus
          />
        </label>
        <button className="primary">Sign in</button>
      </fieldset>
      <Message state={state} />
    </form>
  );
}
