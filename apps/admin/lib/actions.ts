'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import {
  api,
  dropSession,
  keepPending,
  keepSession,
  pendingToken,
  request,
} from './api';
import {
  attempt,
  type FormState,
  id,
  optional,
  save,
  saveAndOpen,
  text,
} from './form';
import type {
  Account,
  Channel,
  Import,
  ListingDetail,
  Listing,
  Option,
  Page,
  PickerKind,
  Place,
  Skill,
} from './types';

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

const paise = (rupees: string) =>
  rupees === '' ? undefined : Math.round(Number(rupees) * 100);
const minutes = (time: string) => {
  const [hours, rest] = time.split(':').map(Number);
  return hours! * 60 + rest!;
};

/** The rows of a repeated group. The first field is the one that must be filled. */
function rows<K extends string>(form: FormData, ...names: K[]) {
  const columns = names.map((n) => form.getAll(n).map((v) => String(v).trim()));
  return columns[0]!
    .map(
      (_, i) =>
        Object.fromEntries(names.map((n, c) => [n, columns[c]![i] ?? ''])) as {
          [N in K]: string;
        },
    )
    .filter((row) => row[names[0]!]);
}

export async function saveBusiness(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  return saveAndOpen(async () => {
    await api(`/admin/entities/${id(form)}/business`, {
      method: 'PUT',
      version: Number(form.get('version')),
      body: {
        branches: rows(
          form,
          'branchName',
          'branchId',
          'branchPlace',
          'branchAddress',
        ).map((b) => ({
          id: b.branchId || undefined,
          name: b.branchName,
          locationId: b.branchPlace,
          addressLine: b.branchAddress || undefined,
        })),
        services: rows(
          form,
          'serviceName',
          'serviceId',
          'serviceNameHi',
          'priceMin',
          'priceMax',
          'serviceState',
        ).map((s) => ({
          id: s.serviceId || undefined,
          name: s.serviceName,
          nameHi: s.serviceNameHi || undefined,
          priceMinPaise: paise(s.priceMin),
          priceMaxPaise: paise(s.priceMax),
          isActive: s.serviceState === 'on',
        })),
        hours: rows(form, 'opens', 'day', 'closes').map((h) => {
          const opensMinute = minutes(h.opens);
          const closes = minutes(h.closes);
          return {
            dayOfWeek: Number(h.day),
            opensMinute,
            // Closing at 01:00 after opening at 18:00 means the next day.
            closesMinute: closes > opensMinute ? closes : closes + 1440,
          };
        }),
      },
    });
    return `/listings/${id(form)}`;
  });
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
export async function reviewRecord(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const decision = text(form, 'decision');
  const body = {
    version: Number(form.get('version')),
    reason: text(form, 'reason'),
  };
  const kind =
    form.get('kind') === 'responsibilities' ? 'responsibilities' : 'entities';
  const route =
    form.get('emergency') === 'true' && decision === 'PUBLISH'
      ? 'emergency'
      : kind;
  return attempt(async () => {
    if (decision === 'CHECK')
      await api(`/admin/${kind}/${id(form)}/reconfirm`, {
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

export async function saveResponsibility(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const existing = text(form, 'id');
  const days = form.getAll('stepDays').map(String);
  const notes = form.getAll('stepNote').map(String);
  let saved = existing;
  const result = await attempt(async () => {
    const body = {
      departmentId: text(form, 'departmentId'),
      designationId: optional(form, 'designationId'),
      locationId: text(form, 'locationId'),
      categoryId: text(form, 'categoryId'),
      title: text(form, 'title'),
      titleHi: optional(form, 'titleHi'),
      procedure: optional(form, 'procedure'),
      procedureHi: optional(form, 'procedureHi'),
      complaintUrl: optional(form, 'complaintUrl'),
      sourceId: text(form, 'sourceId'),
      sourceReference: text(form, 'sourceReference'),
      escalation: form.getAll('stepPost').flatMap((designationId, i) =>
        designationId
          ? [
              {
                designationId,
                afterDays: days[i] ? Number(days[i]) : undefined,
                note: notes[i] || undefined,
              },
            ]
          : [],
      ),
    };
    const record = existing
      ? await api<{ id: string }>(`/admin/responsibilities/${id(form)}`, {
          method: 'PATCH',
          version: Number(form.get('version')),
          body,
        })
      : await api<{ id: string }>('/admin/responsibilities', {
          method: 'POST',
          body,
        });
    saved = record.id;
  });
  if (result.error) return result;
  revalidatePath('/', 'layout');
  redirect(`/responsibilities/${saved}`);
}

export async function saveOfficer(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  return attempt(async () => {
    await api(`/admin/designations/${id(form)}/assignments`, {
      method: 'POST',
      version: Number(form.get('version')),
      body: {
        officerName:
          text(form, 'decision') === 'VACANT'
            ? undefined
            : text(form, 'officerName'),
        startsOn: text(form, 'startsOn'),
        sourceId: text(form, 'sourceId'),
        sourceReference: optional(form, 'sourceReference'),
      },
    });
    revalidatePath('/', 'layout');
    return { done: 'Saved. The post is waiting for review now.' };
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

export async function changeSource(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  return save(() =>
    api(`/admin/data-sources/${id(form)}`, {
      method: 'PATCH',
      body: {
        name: text(form, 'name'),
        url: optional(form, 'url'),
        permittedUse: text(form, 'permittedUse'),
        reviewIntervalDays: Number(form.get('reviewIntervalDays')),
        isActive: form.has('isActive'),
      },
    }),
  );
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

const LISTING_PICKERS: Partial<Record<PickerKind, string | undefined>> = {
  office: 'DEPARTMENT',
  post: 'DESIGNATION',
  business: 'ORGANIZATION',
  listing: undefined,
};

/** Suggestions for the pickers. */
export async function findOptions(
  what: PickerKind,
  q: string,
): Promise<Option[]> {
  if (q.trim().length < 2) return [];
  if (what in LISTING_PICKERS) {
    const { items } = await api<Page<Listing>>('/admin/entities', {
      query: { type: LISTING_PICKERS[what], q },
    });
    return distinct(
      items.map((l) => ({
        id: l.id,
        label: [l.displayName, l.locationName].filter(Boolean).join(', '),
      })),
    );
  }
  if (what === 'account') {
    const { items } = await api<Page<Account>>('/admin/users', {
      query: { q },
    });
    return distinct(
      items.map((u) => ({
        id: u.id,
        label: [u.displayName ?? 'Account without a profile', u.phoneMasked]
          .filter(Boolean)
          .join(', '),
      })),
    );
  }
  if (what === 'skill') {
    const { items } = await api<Page<Skill>>('/admin/skills', { query: { q } });
    return distinct(items.map((k) => ({ id: k.id, label: k.name })));
  }
  if (what === 'anyplace') {
    // Places that are switched off too, which the public search leaves out.
    const { items } = await api<Page<Place>>('/admin/locations', {
      query: { q },
    });
    return distinct(
      items.map((l) => ({
        id: l.id,
        label: [l.name, l.parentName].filter(Boolean).join(', '),
      })),
    );
  }
  const { items } = await request<
    Page<{ id: string; name: string; ancestors: { name: string }[] }>
  >('/locations', { query: { q } });
  return distinct(
    items.slice(0, 20).map((l) => ({
      id: l.id,
      label: [
        l.name,
        ...l.ancestors
          .slice(1)
          .map((a) => a.name)
          .reverse(),
      ].join(', '),
    })),
  );
}

/** A picker finds its choice by the label, so two choices never share one. */
const distinct = (options: Option[]) =>
  options.map((o) =>
    options.some((x) => x !== o && x.label === o.label)
      ? { ...o, label: `${o.label} (${o.id.slice(-6)})` }
      : o,
  );
