'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ApiError, checkContact } from './api';
import { safePath } from './format';
import { PLACE_COOKIE, parsePlace } from './page';
import { isLang, type Lang, text } from './text';
import type { ContactCheck } from './types';

const langFrom = (value: unknown): Lang =>
  typeof value === 'string' && isLang(value) ? value : 'en';

export async function choosePlace(form: FormData) {
  const place = parsePlace(form.get('place'));
  if (place)
    (await cookies()).set(PLACE_COOKIE, JSON.stringify(place), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 180 * 24 * 60 * 60,
      path: '/',
    });
  redirect(safePath(langFrom(form.get('lang')), form.get('back')));
}

export interface CheckState {
  value: string;
  result?: ContactCheck;
  error?: string;
}

/** A form post, so the number never appears in an address or a log. */
export async function checkAction(
  _: CheckState,
  form: FormData,
): Promise<CheckState> {
  const lang = langFrom(form.get('lang'));
  const t = text(lang);
  const value = String(form.get('value') ?? '')
    .trim()
    .slice(0, 200);
  if (value.length < 3) return { value, error: t.checkInvalid };
  try {
    return { value, result: await checkContact(value, lang) };
  } catch (error) {
    return {
      value,
      error:
        error instanceof ApiError && error.status === 429
          ? t.tooMany
          : `${t.error}. ${t.errorBody}`,
    };
  }
}
