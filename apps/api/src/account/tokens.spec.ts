import { newAccessToken, readAccessToken } from './tokens.js';

const secret = 's'.repeat(40);

describe('access tokens', () => {
  it('name a session for fifteen minutes', () => {
    const { accessToken } = newAccessToken('session', secret, 0);
    expect(readAccessToken(accessToken, secret, 14 * 60_000)).toBe('session');
    expect(readAccessToken(accessToken, secret, 15 * 60_000)).toBeNull();
  });

  it('are worth nothing with another secret, or without one', () => {
    const { accessToken } = newAccessToken('session', secret);
    expect(readAccessToken(accessToken, 'x'.repeat(40))).toBeNull();
    expect(readAccessToken(accessToken, '')).toBeNull();
    expect(readAccessToken('', secret)).toBeNull();
    expect(readAccessToken(`${accessToken}x`, secret)).toBeNull();
  });
});
