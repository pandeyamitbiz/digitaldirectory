'use client';

import { startTransition, useActionState, type ReactNode } from 'react';
import type { FormState } from '@/lib/actions';

type Action<S> = (state: Awaited<S>, form: FormData) => Promise<S>;

/**
 * A form that keeps what was typed when the server refuses it. React clears a
 * form after an action, so the action is started by hand.
 */
export function useForm<S extends FormState>(
  action: Action<S>,
  initial: Awaited<S>,
) {
  const [state, dispatch, pending] = useActionState(action, initial);
  return {
    state,
    pending,
    onSubmit(event: React.FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const button = (event.nativeEvent as SubmitEvent).submitter;
      const form = new FormData(event.currentTarget, button);
      startTransition(() => dispatch(form));
    },
  };
}

export function Message({ state }: { state: FormState }) {
  if (state.error) {
    return (
      <div className="message error" role="alert">
        <p>{state.error}</p>
        {state.fields?.length ? (
          <ul>
            {state.fields.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }
  return state.done ? (
    <p className="message" role="status">
      {state.done}
    </p>
  ) : null;
}

export function ActionForm({
  action,
  children,
  className,
}: {
  action: Action<FormState>;
  children: ReactNode;
  className?: string;
}) {
  const { state, pending, onSubmit } = useForm(action, {});
  return (
    <form onSubmit={onSubmit} className={className} aria-busy={pending}>
      <fieldset disabled={pending}>{children}</fieldset>
      <Message state={state} />
    </form>
  );
}
