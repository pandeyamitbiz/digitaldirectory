'use server';

import { api } from './api';
import {
  attempt,
  type FormState,
  id,
  optional,
  save,
  saveAndOpen,
  text,
} from './form';
import type { Evidence } from './types';

const post = <T = unknown>(path: string, body: unknown) =>
  api<T>(path, { method: 'POST', body });
/** A form sends a day. The API wants the moment at which that day ends in India. */
const endOfDay = (day: string | undefined) => day && `${day}T23:59:59+05:30`;

export async function openCase(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    const { id } = await post<{ id: string }>('/admin/moderation/cases', {
      userId: optional(form, 'userId'),
      entityId: optional(form, 'entityId'),
      severity: text(form, 'severity'),
      reason: text(form, 'reason'),
      details: text(form, 'details'),
    });
    return `/cases/${id}`;
  });
}

export async function actOnCase(_: FormState, form: FormData) {
  return save(
    () =>
      post(`/admin/moderation/cases/${id(form)}/actions`, {
        action: text(form, 'decision'),
        reason: text(form, 'reason'),
        notifyUser: form.has('notifyUser'),
      }),
    'Done.',
  );
}

export async function openVerification(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    const { id } = await post<{ id: string }>('/admin/verifications', {
      entityId: text(form, 'entityId'),
      type: text(form, 'type'),
      scope: text(form, 'scope'),
    });
    return `/verifications/${id}`;
  });
}

export async function decideVerification(_: FormState, form: FormData) {
  const decision = text(form, 'decision');
  return save(
    () =>
      post(`/admin/verifications/${id(form)}/decision`, {
        decision,
        reason: text(form, 'reason'),
        ...(decision === 'VERIFY'
          ? {
              method: text(form, 'method'),
              expiresAt: endOfDay(optional(form, 'expiresOn')),
            }
          : {}),
      }),
    'Done.',
  );
}

export async function decideClaim(_: FormState, form: FormData) {
  return save(
    () =>
      post(`/admin/business-claims/${id(form)}/decision`, {
        decision: text(form, 'decision'),
        reason: text(form, 'reason'),
      }),
    'Done.',
  );
}

export interface EvidenceState extends FormState {
  shown?: Evidence;
}

/** Goes straight to the open page, like a revealed detail. */
export async function showEvidence(
  _: EvidenceState,
  form: FormData,
): Promise<EvidenceState> {
  const kind =
    text(form, 'kind') === 'verifications'
      ? 'verifications'
      : 'business-claims';
  return attempt<EvidenceState>(async () => ({
    shown: await api<Evidence>(`/admin/${kind}/${id(form)}/evidence`),
  }));
}

export async function decideBusinessChange(_: FormState, form: FormData) {
  return save(
    () =>
      post(`/admin/business-changes/${id(form)}/decision`, {
        decision: text(form, 'decision'),
        reason: text(form, 'reason'),
        changedAt: text(form, 'changedAt'),
      }),
    'Done.',
  );
}

export async function openPrivacyRequest(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    const { id } = await post<{ id: string }>('/admin/privacy-requests', {
      type: text(form, 'type'),
      userId: optional(form, 'userId'),
      details: text(form, 'details'),
    });
    return `/privacy/${id}`;
  });
}

export async function decidePrivacyRequest(_: FormState, form: FormData) {
  return save(
    () =>
      post(`/admin/privacy-requests/${id(form)}/decision`, {
        decision: text(form, 'decision'),
        reason: text(form, 'reason'),
      }),
    'Done.',
  );
}

export async function actOnAccount(_: FormState, form: FormData) {
  return save(
    () =>
      post(`/admin/users/${id(form)}/actions`, {
        action: text(form, 'decision'),
        reason: text(form, 'reason'),
      }),
    'Done.',
  );
}

export async function setTrust(_: FormState, form: FormData) {
  return save(() =>
    post(`/admin/users/${id(form)}/trust`, {
      trustTier: text(form, 'trustTier'),
      reason: text(form, 'reason'),
    }),
  );
}

export interface RevealState extends FormState {
  shown?: { field: string; value: string; expiresAt: string };
}

/** The value goes straight to the open page. It is never stored or put in a link. */
export async function revealDetail(
  _: RevealState,
  form: FormData,
): Promise<RevealState> {
  return attempt<RevealState>(async () => ({
    shown: await post<NonNullable<RevealState['shown']>>(
      `/admin/users/${id(form)}/reveal`,
      {
        field: text(form, 'field'),
        caseId: text(form, 'caseId'),
        reason: text(form, 'reason'),
      },
    ),
  }));
}

export async function saveLimit(_: FormState, form: FormData) {
  return save(() =>
    api('/admin/abuse-limits', {
      method: 'PUT',
      body: [
        {
          tier: text(form, 'tier'),
          key: text(form, 'key'),
          value: Number(form.get('value')),
        },
      ],
    }),
  );
}
