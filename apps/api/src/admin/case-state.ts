import type { Prisma } from '../generated/prisma/client.js';

/** States in which someone still has to do something. */
export const OPEN_CASE = {
  in: ['OPEN', 'IN_PROGRESS', 'APPEALED'],
} satisfies Prisma.EnumCaseStatusFilter;
export const OPEN_PRIVACY = {
  in: ['RECEIVED', 'IDENTITY_CHECK', 'IN_PROGRESS'],
} satisfies Prisma.EnumPrivacyRequestStatusFilter;
export const OPEN_VERIFICATION = {
  in: ['SUBMITTED', 'IN_REVIEW'],
} satisfies Prisma.EnumVerificationStatusFilter;
export const OPEN_CLAIM = {
  in: ['SUBMITTED', 'IN_REVIEW'],
} satisfies Prisma.EnumReviewStatusFilter;
