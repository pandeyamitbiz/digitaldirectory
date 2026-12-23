import { Problem } from '../common/problem.js';
import type { TrustTier, UserStatus } from '../generated/prisma/enums.js';

/** The signed-in person of a request. */
export interface UserContext {
  id: string;
  sessionId: string;
  status: UserStatus;
  trustTier: TrustTier;
  isAdult: boolean;
  requestId: string;
}

/** A restricted account may read and withdraw, but not reach or be found by anyone. */
export function requireActive(user: UserContext): void {
  if (user.status !== 'ACTIVE')
    throw new Problem(
      403,
      'ACCOUNT_RESTRICTED',
      'Your account is restricted. Contact support.',
    );
}

export function requireAdult(user: UserContext): void {
  requireActive(user);
  if (!user.isAdult)
    throw new Problem(
      403,
      'ADULT_DECLARATION_REQUIRED',
      'Confirm that you are 18 or older first',
    );
}
