'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import {
  api,
  ApiError,
  dropSession,
  keepPending,
  keepSession,
  pendingToken,
  request,
} from './api';
import type {
  Channel,
  Import,
  ListingDetail,
  Listing,
  Option,
  Page,
} from './types';

export interface FormState {
  error?: string;
  fields?: string[];
  done?: string;
}

const text = (form: FormData, name: string) =>
  String(form.get(name) ?? '').trim();
const optional = (form: FormData, name: string) =>
  text(form, name) || undefined;
const id = (form: FormData, name = 'id') =>
  encodeURIComponent(text(form, name));

/** Turns an API refusal into a message on the form. Everything else is a real error. */
async function attempt<S extends FormState>(
  work: () => Promise<S | void>,
): Promise<S | FormState> {
  try {
    return (await work()) ?? {};
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 429)
      return { error: 'Too many tries. Wait a minute.' };
    return {
      error: error.message,
      fields: error.fields.map((f) =>
        f.path ? `${f.path}: ${f.message}` : f.message,
      ),
    };
  }
}

interface Session {
  token: string;
  expiresAt: string;
}

export interface SignInState extends FormState {
  step?: 'code';
  qr?: string;
  secret?: string;
}

export async function signIn(
  _: SignInState,
  form: FormData,
): Promise<SignInState> {
  return attempt<SignInState>(async () => {
    await keepPending(
      await request<Session>('/admin/auth/login', {
        method: 'POST',
        body: { email: text(form, 'email'), password: form.get('password') },
      }),
    );
    return { step: 'code' };
  });
}

export async function setUp(
  _: SignInState,
  form: FormData,
): Promise<SignInState> {
  if (form.get('password') !== form.get('repeat'))
    return { error: 'The two passwords differ.' };
  return attempt<SignInState>(async () => {
    const setup = await request<
      Session & { totpSecret: string; totpUri: string }
    >('/admin/auth/setup', {
      method: 'POST',
      body: {
        setupCode: text(form, 'setupCode'),
        password: form.get('password'),
      },
    });
    await keepPending(setup);
    return {
      step: 'code',
      qr: await QRCode.toDataURL(setup.totpUri, { margin: 1, width: 220 }),
      secret: setup.totpSecret,
    };
  });
}

export async function confirmCode(
  previous: SignInState,
  form: FormData,
): Promise<SignInState> {
  const result = await attempt(async () => {
    await keepSession(
      await request<Session>('/admin/auth/mfa', {
        method: 'POST',
        token: await pendingToken(),
        body: { code: text(form, 'code').replace(/\s/g, '') },
      }),
    );
  });
  if (result.error) return { ...previous, ...result };
  redirect('/');
}

export async function signOut() {
  await api('/admin/auth/logout', { method: 'POST' });
  await dropSession();
  redirect('/sign-in');
}

function channels(form: FormData): Channel[] {
  const labels = form.getAll('channelLabel').map(String);
  const values = form.getAll('channelValue').map((v) => String(v).trim());
  return form.getAll('channelKind').flatMap((kind, i) =>
    values[i]
      ? [
          {
            kind: String(kind),
            label: labels[i] || undefined,
            value: values[i],
          },
        ]
      : [],
  );
}

function details(form: FormData, type: string) {
  if (type === 'ORGANIZATION')
    return {
      kind: text(form, 'kind'),
      website: optional(form, 'website'),
      isAppointmentOnly: form.has('isAppointmentOnly'),
    };
  if (type === 'DEPARTMENT') {
    return {
      abbreviation: optional(form, 'abbreviation'),
      officeAddress: optional(form, 'officeAddress'),
      complaintProcedure: optional(form, 'complaintProcedure'),
      complaintProcedureHi: optional(form, 'complaintProcedureHi'),
    };
  }
  return type === 'DESIGNATION'
    ? { departmentId: text(form, 'departmentId') }
    : {};
}

export async function saveListing(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const existing = text(form, 'id');
  const type = text(form, 'type');
  let saved = existing;
  const result = await attempt(async () => {
    const body = {
      type,
      displayName: text(form, 'displayName'),
      displayNameHi: optional(form, 'displayNameHi'),
      summary: optional(form, 'summary'),
      summaryHi: optional(form, 'summaryHi'),
      locationId: optional(form, 'locationId'),
      categoryIds: form.getAll('categoryIds'),
      sourceId: optional(form, 'sourceId'),
      sourceReference: optional(form, 'sourceReference'),
      publicChannels: channels(form),
      details: details(form, type),
    };
    const listing = existing
      ? await api<ListingDetail>(`/admin/entities/${id(form)}`, {
          method: 'PATCH',
          version: Number(form.get('version')),
          body,
        })
      : await api<ListingDetail>('/admin/entities', { method: 'POST', body });
    saved = listing.id;
  });
  if (result.error) return result;
  revalidatePath('/', 'layout');
  redirect(`/listings/${saved}`);
}

export async function saveEmergency(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  return attempt(async () => {
    await api('/admin/emergency', {
      method: 'PUT',
      version: Number(form.get('version')),
      body: {
        entityId: text(form, 'id'),
        categoryId: text(form, 'categoryId'),
        serviceClass: text(form, 'serviceClass'),
        isNational: form.has('isNational'),
        is24x7: form.has('is24x7'),
        sortOrder: Number(form.get('sortOrder')),
      },
    });
    revalidatePath('/', 'layout');
    return { done: 'Saved. It is waiting for review now.' };
  });
}

/** One form with several buttons. The button that was pressed names the decision. */
export async function reviewListing(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const decision = text(form, 'decision');
  const body = {
    version: Number(form.get('version')),
    reason: text(form, 'reason'),
  };
  const route =
    form.get('emergency') === 'true' && decision === 'PUBLISH'
      ? 'emergency'
      : 'entities';
  return attempt(async () => {
    if (decision === 'CHECK')
      await api(`/admin/entities/${id(form)}/reconfirm`, {
        method: 'POST',
        body,
      });
    else
      await api(`/admin/${route}/${id(form)}/decision`, {
        method: 'POST',
        body: { ...body, decision },
      });
    revalidatePath('/', 'layout');
    return { done: 'Done.' };
  });
}

export async function addSource(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  return attempt(async () => {
    await api('/admin/data-sources', {
      method: 'POST',
      body: {
        name: text(form, 'name'),
        kind: text(form, 'kind'),
        url: optional(form, 'url'),
        permittedUse: text(form, 'permittedUse'),
        reviewIntervalDays: Number(form.get('reviewIntervalDays')),
      },
    });
    revalidatePath('/sources');
    return {
      done: 'Source added. Nothing from it can be published until its permission is recorded.',
    };
  });
}

export async function setPermission(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  return attempt(async () => {
    await api(`/admin/data-sources/${id(form)}/permission`, {
      method: 'POST',
      body: {
        publishAllowed: text(form, 'decision') === 'ALLOW',
        reference: text(form, 'reference'),
      },
    });
    revalidatePath('/', 'layout');
    return { done: 'Recorded.' };
  });
}

export async function uploadImport(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return { error: 'Choose a file.' };
  let created = '';
  const result = await attempt(async () => {
    const made = await api<Import>('/admin/imports', {
      method: 'POST',
      file,
      query: {
        locationId: optional(form, 'locationId'),
        fileName: file.name.slice(0, 200),
      },
    });
    created = made.id;
  });
  if (result.error) return result;
  redirect(`/imports/${created}`);
}

export async function decideImport(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const row = text(form, 'rowId');
  return attempt(async () => {
    await api(
      `/admin/imports/${id(form)}${row ? `/rows/${encodeURIComponent(row)}` : ''}/decision`,
      {
        method: 'POST',
        body: {
          decision: text(form, 'decision'),
          reason: text(form, 'reason'),
          categoryId: optional(form, 'categoryId'),
        },
      },
    );
    revalidatePath('/', 'layout');
    return { done: 'Done.' };
  });
}

/** Suggestions for the place and office pickers. */
export async function findOptions(
  what: 'place' | 'office',
  q: string,
): Promise<Option[]> {
  if (q.trim().length < 2) return [];
  if (what === 'office') {
    const { items } = await api<Page<Listing>>('/admin/entities', {
      query: { type: 'DEPARTMENT', q },
    });
    return items.map((l) => ({ id: l.id, label: l.displayName }));
  }
  const { items } = await request<
    Page<{ id: string; name: string; ancestors: { name: string }[] }>
  >('/locations', { query: { q } });
  return items.slice(0, 20).map((l) => ({
    id: l.id,
    label: [
      l.name,
      ...l.ancestors
        .slice(1)
        .map((a) => a.name)
        .reverse(),
    ].join(', '),
  }));
}
