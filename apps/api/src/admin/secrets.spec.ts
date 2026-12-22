import {
  currentTotp,
  decryptField,
  encryptField,
  hashPassword,
  matchTotp,
  newTotpSecret,
  verifyPassword,
} from './secrets.js';

describe('password', () => {
  it('accepts only the right one and salts each hash', async () => {
    const [a, b] = await Promise.all([
      hashPassword('correct horse'),
      hashPassword('correct horse'),
    ]);
    expect(a).not.toBe(b);
    expect(await verifyPassword('correct horse', a)).toBe(true);
    expect(await verifyPassword('Correct horse', a)).toBe(false);
    expect(await verifyPassword('anything', undefined)).toBe(false);
  });
});

describe('one-time code', () => {
  // RFC 6238, appendix B, shortened to 6 digits. The secret is "12345678901234567890".
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1234567890, '005924'],
    [20000000000, '353130'],
  ])('matches the standard at %i seconds', (seconds, code) => {
    expect(currentTotp(secret, seconds * 1000)).toBe(code);
    expect(matchTotp(secret, code, seconds * 1000)).toBe(
      Math.floor(seconds / 30),
    );
  });

  it('allows one step of clock difference, not more', () => {
    const own = newTotpSecret();
    const now = 1_800_000_000_000;
    const code = currentTotp(own, now);
    expect(matchTotp(own, code, now + 30_000)).not.toBeNull();
    expect(matchTotp(own, code, now + 90_000)).toBeNull();
  });
});

it('encrypts a field so that a changed value is refused', () => {
  const key = Buffer.alloc(32, 3).toString('base64');
  const sealed = encryptField('secret', key);
  expect(decryptField(sealed, key)).toBe('secret');
  sealed[sealed.length - 1]! ^= 1;
  expect(() => decryptField(sealed, key)).toThrow();
});
