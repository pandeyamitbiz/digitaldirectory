import { createHash, createPrivateKey, sign } from 'node:crypto';

/** JSON with sorted keys and no spaces, so the app can rebuild the same bytes. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

/** Ed25519 over the canonical JSON of the whole bundle except the signature itself. */
export function signBundle(bundle: object, privateKeyBase64: string): string {
  const key = createPrivateKey({
    key: Buffer.from(privateKeyBase64, 'base64'),
    format: 'der',
    type: 'pkcs8',
  });
  return sign(null, Buffer.from(canonicalJson(bundle)), key).toString('base64');
}
