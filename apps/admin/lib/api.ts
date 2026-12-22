import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Me } from './types';

const BASE = process.env.API_BASE_URL ?? 'http://localhost:3000/api/v1';
const SESSION = 'dd_admin';
/** The password-only token, kept until the code is confirmed. */
const PENDING = 'dd_admin_pending';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    title: string,
    readonly fields: { path: string; message: string }[] = [],
  ) {
    super(title);
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  query?: Record<string, string | undefined>;
  body?: unknown;
  /** Sent as it is, for import files. */
  file?: Blob;
  version?: number;
  token?: string;
}

/** Calls the API. The token stays on the server: browsers only hold an httpOnly cookie. */
export async function request<T>(path: string, o: Options = {}): Promise<T> {
  const query = new URLSearchParams(
    Object.entries(o.query ?? {}).filter((e): e is [string, string] =>
      Boolean(e[1]),
    ),
  );
  const response = await fetch(`${BASE}${path}?${query}`, {
    method: o.method ?? 'GET',
    cache: 'no-store',
    headers: {
      ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}),
      ...(o.version === undefined ? {} : { 'If-Match': `"${o.version}"` }),
      ...(o.file
        ? { 'Content-Type': 'application/vnd.digitaldirectory.import+json' }
        : o.body
          ? { 'Content-Type': 'application/json' }
          : {}),
    },
    body: o.file ?? (o.body ? JSON.stringify(o.body) : undefined),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json();
  if (response.ok) return data as T;
  throw new ApiError(response.status, data.code, data.title, data.fields);
}

/** Calls the API as the signed-in administrator. */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const token = (await cookies()).get(SESSION)?.value;
  if (!token) redirect('/sign-in');
  try {
    return await request<T>(path, { ...options, token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401)
      redirect('/sign-in?expired=1');
    throw error;
  }
}

export const currentAdmin = cache(() => api<Me>('/admin/me'));

async function setCookie(name: string, token: string, expiresAt: string) {
  (await cookies()).set(name, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(expiresAt),
  });
}
export const keepPending = (s: { token: string; expiresAt: string }) =>
  setCookie(PENDING, s.token, s.expiresAt);
export const pendingToken = async () => (await cookies()).get(PENDING)?.value;
export async function keepSession(s: { token: string; expiresAt: string }) {
  await setCookie(SESSION, s.token, s.expiresAt);
  (await cookies()).delete(PENDING);
}
export const dropSession = async () => void (await cookies()).delete(SESSION);
