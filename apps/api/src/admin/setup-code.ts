import { hashToken, newToken } from './secrets.js';

const LIFETIME_MS = 48 * 60 * 60 * 1000;

/**
 * A setup code that works once, for 48 hours, and the account fields that go
 * with it. The old password, authenticator and lock all end.
 */
export function newSetup() {
  const code = newToken();
  return {
    code,
    account: {
      status: 'INVITED' as const,
      setupCodeHash: hashToken(code),
      setupExpiresAt: new Date(Date.now() + LIFETIME_MS),
      passwordHash: null,
      totpSecretCiphertext: null,
      totpLastStep: null,
      mfaEnrolledAt: null,
      failedAttempts: 0,
      lockedUntil: null,
    },
  };
}
