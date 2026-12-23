import { guestVisible } from '../discovery/entity-view.js';
import { Prisma } from '../generated/prisma/client.js';

/** Someone whose account works, with no block in either direction. */
export const reachable = (viewerId: string) =>
  ({
    status: 'ACTIVE',
    blockedUsersAsBlocker: { none: { blockedId: viewerId } },
    blockedUsersAsBlocked: { none: { blockerId: viewerId } },
  }) satisfies Prisma.UserWhereInput;

const connectedTo = (viewerId: string) =>
  ({
    OR: [
      {
        connectionsAsUserLow: {
          some: { userHighId: viewerId, revokedAt: null },
        },
      },
      {
        connectionsAsUserHigh: {
          some: { userLowId: viewerId, revokedAt: null },
        },
      },
    ],
  }) satisfies Prisma.UserWhereInput;

/** People who chose to be found. */
export const listedPerson = (viewerId: string) =>
  ({
    type: 'PROFILE',
    status: 'PUBLISHED',
    isDiscoverable: true,
    profile: { user: reachable(viewerId) },
  }) satisfies Prisma.DirectoryEntityWhereInput;

/** Listings this viewer may open. A connection may open a profile that is not listed. */
export const visibleTo = (
  viewerId: string | undefined,
): Prisma.DirectoryEntityWhereInput =>
  viewerId
    ? {
        OR: [
          guestVisible,
          listedPerson(viewerId),
          {
            type: 'PROFILE',
            status: { in: ['DRAFT', 'PUBLISHED'] },
            profile: {
              user: { ...reachable(viewerId), ...connectedTo(viewerId) },
            },
          },
        ],
      }
    : guestVisible;

/**
 * The same rule as listedPerson, for search. It reads the live records and not the
 * search copy, so a withdrawal or a block works at once.
 */
export const listedPersonSql = (viewerId: string) => Prisma.sql`EXISTS (
  SELECT 1 FROM directory_entities e
  JOIN profiles p ON p.entity_id = e.id
  JOIN users u ON u.id = p.user_id
  WHERE e.id = d.entity_id AND e.status = 'PUBLISHED' AND e.is_discoverable AND u.status = 'ACTIVE'
    AND NOT EXISTS (
      SELECT 1 FROM blocked_users b
      WHERE (b.blocker_id = u.id AND b.blocked_id = ${viewerId}::uuid)
         OR (b.blocker_id = ${viewerId}::uuid AND b.blocked_id = u.id)))`;
