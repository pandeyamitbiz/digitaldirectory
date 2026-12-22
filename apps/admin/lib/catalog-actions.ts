'use server';

import { api } from './api';
import { type FormState, id, optional, save, saveAndOpen, text } from './form';

/** Creates a record, or changes it when the form names one. */
const store = <T = { id: string }>(
  path: string,
  form: FormData,
  body: unknown,
) =>
  text(form, 'id')
    ? api<T>(`${path}/${id(form)}`, { method: 'PATCH', body })
    : api<T>(path, { method: 'POST', body });

/** One word or phrase on each line. */
const lines = (form: FormData, name: string) => [
  ...new Set(
    text(form, name)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
  ),
];
const aliases = (form: FormData) =>
  ['en', 'hi'].flatMap((locale) =>
    lines(form, `aliases-${locale}`).map((term) => ({ term, locale })),
  );

export async function savePlace(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    const place = await store('/admin/locations', form, {
      parentId: optional(form, 'parentId'),
      type: text(form, 'type'),
      name: text(form, 'name'),
      nameHi: optional(form, 'nameHi'),
      lgdCode: optional(form, 'lgdCode'),
      pincode: optional(form, 'pincode'),
      isEnabled: form.has('isEnabled'),
    });
    return `/places/${place.id}`;
  });
}

export async function saveCategory(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    const kind = text(form, 'kind');
    await store('/admin/categories', form, {
      parentId: optional(form, 'parentId'),
      kind,
      slug: text(form, 'slug'),
      name: text(form, 'name'),
      nameHi: optional(form, 'nameHi'),
      icon: optional(form, 'icon'),
      sortOrder: Number(form.get('sortOrder')),
      isActive: form.has('isActive'),
      aliases: aliases(form),
    });
    return `/categories?kind=${kind}`;
  });
}

export async function saveSkill(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    const skill = await store('/admin/skills', form, {
      categoryId: optional(form, 'categoryId'),
      slug: text(form, 'slug'),
      name: text(form, 'name'),
      nameHi: optional(form, 'nameHi'),
      isActive: form.has('isActive'),
      aliases: aliases(form),
    });
    return `/skills/${skill.id}`;
  });
}

export async function mergeSkill(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    const into = text(form, 'intoId');
    await api(`/admin/skills/${id(form)}/merge`, {
      method: 'POST',
      body: { intoId: into },
    });
    return `/skills/${into}`;
  });
}

export async function savePage(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    const slug = text(form, 'slug');
    const locale = text(form, 'locale');
    await api(`/admin/content/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      body: {
        locale,
        title: text(form, 'title'),
        body: text(form, 'body'),
        isPublished: form.has('isPublished'),
      },
    });
    return '/pages';
  });
}

export async function addPolicy(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    await api('/admin/policies', {
      method: 'POST',
      body: {
        key: text(form, 'key'),
        version: text(form, 'version'),
        locale: text(form, 'locale'),
        body: text(form, 'body'),
        effectiveAt: `${text(form, 'effectiveOn')}T00:00:00+05:30`,
      },
    });
    return '/policies';
  });
}

export async function saveTemplate(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    await api('/admin/notification-templates', {
      method: 'PUT',
      body: {
        key: text(form, 'key'),
        channel: text(form, 'channel'),
        locale: text(form, 'locale'),
        title: optional(form, 'title'),
        body: text(form, 'body'),
        dltTemplateId: optional(form, 'dltTemplateId'),
        isActive: form.has('isActive'),
      },
    });
    return '/templates';
  });
}

export async function saveCommunity(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    const community = await store('/admin/communities', form, {
      name: text(form, 'name'),
      kind: text(form, 'kind'),
      description: optional(form, 'description'),
      locationId: optional(form, 'locationId'),
      ownerId: text(form, 'ownerId'),
      status: text(form, 'status'),
    });
    return `/communities/${community.id}`;
  });
}

export async function saveMember(_: FormState, form: FormData) {
  return save(() =>
    api(`/admin/communities/${id(form)}/members/${id(form, 'memberId')}`, {
      method: 'PATCH',
      body: { role: text(form, 'role'), status: text(form, 'status') },
    }),
  );
}

export async function savePlan(_: FormState, form: FormData) {
  return saveAndOpen(async () => {
    await store('/admin/plans', form, {
      ...(text(form, 'id') ? {} : { key: text(form, 'key') }),
      name: text(form, 'name'),
      pricePaise: Math.round(Number(form.get('price')) * 100),
      interval: text(form, 'interval'),
      features: lines(form, 'features'),
      isActive: form.has('isActive'),
    });
    return '/plans';
  });
}

/** What can be deleted, and the list to open afterwards. */
const DELETABLE: Record<string, { path: string; list: string }> = {
  place: { path: '/admin/locations', list: '/places' },
  category: { path: '/admin/categories', list: '/categories' },
  skill: { path: '/admin/skills', list: '/skills' },
  source: { path: '/admin/data-sources', list: '/sources' },
  page: { path: '/admin/content', list: '/pages' },
  policy: { path: '/admin/policies', list: '/policies' },
  template: { path: '/admin/notification-templates', list: '/templates' },
  plan: { path: '/admin/plans', list: '/plans' },
  role: { path: '/admin/roles', list: '/roles' },
};

export async function removeRecord(_: FormState, form: FormData) {
  const target = DELETABLE[text(form, 'record')];
  if (!target) return { error: 'This cannot be deleted.' };
  return saveAndOpen(async () => {
    await api(`${target.path}/${id(form)}`, {
      method: 'DELETE',
      query: { locale: optional(form, 'locale') },
    });
    return target.list;
  });
}
