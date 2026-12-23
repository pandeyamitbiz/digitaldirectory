import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  personInclude,
  personRef,
  requesterInclude,
  requesterRef,
} from './relations.js';

export const requestInclude = {
  requester: { include: requesterInclude },
  targetEntity: { include: personInclude },
  conversation: true,
  phoneConsent: true,
} satisfies Prisma.ContactRequestInclude;
type Row = Prisma.ContactRequestGetPayload<{ include: typeof requestInclude }>;

/** A request to a business has no single recipient: whoever works there may answer. */
export const isEnquiry = (r: { recipientUserId: string | null }) =>
  r.recipientUserId === null;

export const requestView = (r: Row) =>
  compact({
    id: r.id,
    status:
      r.status === 'PENDING' && r.expiresAt <= new Date()
        ? ('EXPIRED' as const)
        : r.status,
    purpose: r.purpose,
    message: r.message,
    requester: requesterRef(r.requester),
    target: personRef(r.targetEntity),
    createdAt: r.createdAt.toISOString(),
    expiresAt: r.expiresAt.toISOString(),
    respondedAt: r.respondedAt?.toISOString(),
    ...(isEnquiry(r)
      ? {
          conversationId: r.conversation?.id,
          phoneShared: r.phoneConsent?.status === 'GRANTED',
        }
      : {}),
  });
