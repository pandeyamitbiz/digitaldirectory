import { createHmac, timingSafeEqual } from 'node:crypto';

const ACCESS_LIFETIME_MS = 15 * 60 * 1000;

/** A keyed hash. The label keeps hashes made for one use from working for another. */
export const keyedHash = (secret: string, label: string, value: string) =>
  createHmac('sha256', secret).update(`${label}|${value}`).digest('base64url');

export function sameText(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/** A signed pointer to a session. The server still looks the session up on each call. */
export function newAccessToken(
  sessionId: string,
  secret: string,
  now = Date.now(),
) {
  const expiresAt = new Date(now + ACCESS_LIFETIME_MS);
  const body = Buffer.from(
    JSON.stringify([sessionId, expiresAt.getTime()]),
  ).toString('base64url');
  return {
    accessToken: `${body}.${keyedHash(secret, 'access', body)}`,
    accessExpiresAt: expiresAt.toISOString(),
  };
}

/** The session id, or null for a token that is false or too old. */
export function readAccessToken(
  token: string,
  secret: string,
  now = Date.now(),
): string | null {
  const [body = '', signature = ''] = token.split('.');
  if (!secret || !sameText(signature, keyedHash(secret, 'access', body)))
    return null;
  const [sessionId, expiresAt] = JSON.parse(
    Buffer.from(body, 'base64url').toString(),
  ) as [string, number];
  return expiresAt > now ? sessionId : null;
}
