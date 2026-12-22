import 'server-only';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ApiError } from './api';

export interface FormState {
  error?: string;
  fields?: string[];
  done?: string;
}

export const text = (form: FormData, name: string) =>
  String(form.get(name) ?? '').trim();
export const optional = (form: FormData, name: string) =>
  text(form, name) || undefined;
/** The id of a record, ready for a path. */
export const id = (form: FormData, name = 'id') =>
  encodeURIComponent(text(form, name));

/** Turns an API refusal into a message on the form. Everything else is a real error. */
export async function attempt<S extends FormState>(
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

/** Saves and stays on the page. */
export const save = (work: () => Promise<unknown>, done = 'Saved.') =>
  attempt(async () => {
    await work();
    revalidatePath('/', 'layout');
    return { done };
  });

/** Saves and opens the page that `work` names. */
export async function saveAndOpen(
  work: () => Promise<string>,
): Promise<FormState> {
  let path = '/';
  const result = await attempt(async () => {
    path = await work();
  });
  if (result.error) return result;
  revalidatePath('/', 'layout');
  redirect(path);
}
