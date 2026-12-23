import { endConsents } from '../account/consent.service.js';
import { notFound } from '../common/problem.js';
import { recordBadges } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { pair } from '../people/people.service.js';
import { personBadges } from '../people/profile-view.js';
import { listedPerson } from '../people/visible.js';

type Db = Prisma.TransactionClient;

/** Enough of a person to show their name in a list. */
export const personInclude = {
  verificationRecords: { where: { status: 'VERIFIED' } },
  profile: { include: { user: true } },
} satisfies Prisma.DirectoryEntityInclude;
type PersonRow = Prisma.DirectoryEntityGetPayload<{
  include: typeof personInclude;
}>;

/** The name a requester appears under: the personal profile when there is one. */
export const requesterInclude = {
  profiles: {
    include: { entity: { include: personInclude } },
    orderBy: { type: 'asc' },
    take: 1,
  },
} satisfies Prisma.UserInclude;
export type RequesterRow = Prisma.UserGetPayload<{
  include: typeof requesterInclude;
}>;

const NEW_TIERS = ['UNVERIFIED', 'NEWLY_VERIFIED'];

/** How one person, or a business, appears in requests, contacts and conversations. */
export function personRef(row: PersonRow | null | undefined) {
  if (row?.type === 'ORGANIZATION')
    return {
      id: row.id,
      displayName: row.displayName,
      badges: recordBadges(row.verificationRecords),
      isBusiness: true,
    };
  if (!row?.profile) return { displayName: '' };
  return {
    id: row.id,
    displayName: row.displayName,
    badges: personBadges(row),
    isNewAccount: NEW_TIERS.includes(row.profile.user.trustTier),
  };
}

export const requesterRef = (user: RequesterRow) =>
  personRef(user.profiles[0]?.entity);

/**
 * The account behind a profile id, for someone who may know it: they can see the
 * profile, or the two have written to each other. Anyone else gets 404.
 */
export async function knownPerson(
  db: Db,
  viewerId: string,
  entityId: string,
): Promise<string> {
  const row = await db.directoryEntity.findFirst({
    where: {
      id: entityId,
      type: 'PROFILE',
      OR: [
        listedPerson(viewerId),
        {
          profile: {
            user: {
              OR: [
                {
                  contactRequestsAsRequester: {
                    some: { recipientUserId: viewerId },
                  },
                },
                {
                  contactRequestsAsRecipientUser: {
                    some: { requesterId: viewerId },
                  },
                },
                { blockedUsersAsBlocked: { some: { blockerId: viewerId } } },
              ],
            },
          },
        },
      ],
    },
    include: { profile: true },
  });
  const userId = row?.profile?.userId;
  if (!userId || userId === viewerId) throw notFound();
  return userId;
}

/** Makes changes between two people wait for each other, whichever side starts. */
export async function lockPair(db: Db, a: string, b: string): Promise<void> {
  await db.$queryRaw`SELECT 1 FROM users WHERE id IN (${a}::uuid, ${b}::uuid) ORDER BY id FOR UPDATE`;
}

export const isBlocked = async (db: Db, a: string, b: string) =>
  (await db.blockedUser.count({
    where: {
      OR: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
  })) > 0;

/** Ends sharing in both directions and closes the conversation. */
export async function disconnect(
  db: Db,
  byUserId: string,
  otherId: string,
): Promise<boolean> {
  const [userLowId, userHighId] = pair(byUserId, otherId);
  const connection = await db.connection.findFirst({
    where: { userLowId, userHighId, revokedAt: null },
    include: { contactPermissions: { where: { revokedAt: null } } },
  });
  if (!connection) return false;
  const now = new Date();
  await db.connection.update({
    where: { id: connection.id },
    data: { revokedAt: now, revokedById: byUserId },
  });
  await endConsents(
    db,
    connection.contactPermissions.map((p) => p.consentRecordId),
  );
  if (connection.contactRequestId)
    await db.conversation.updateMany({
      where: { contactRequestId: connection.contactRequestId, closedAt: null },
      data: { closedAt: now },
    });
  return true;
}
