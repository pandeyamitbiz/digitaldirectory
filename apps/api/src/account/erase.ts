import { OPEN_CASE } from '../admin/case-state.js';
import { Problem } from '../common/problem.js';
import { settleClaimState } from '../business/claim-state.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import { Prisma } from '../generated/prisma/client.js';

type Db = Prisma.TransactionClient;

/** A business whose last owner goes can be claimed again. One that was never public goes too. */
async function leaveBusinesses(
  db: Db,
  userId: string,
  phoneHash: string | null,
) {
  if (phoneHash)
    await db.organizationInvite.deleteMany({ where: { phoneHash } });
  const claims = await db.businessClaim.findMany({
    where: { claimantId: userId },
  });
  await db.businessClaim.deleteMany({ where: { claimantId: userId } });
  const owned = await db.organizationMember.findMany({
    where: { userId, role: 'OWNER', status: 'ACTIVE' },
  });
  await db.organizationMember.deleteMany({ where: { userId } });
  for (const { organizationId } of owned) {
    const owners = await db.organizationMember.count({
      where: { organizationId, role: 'OWNER', status: 'ACTIVE' },
    });
    if (owners) continue;
    const { count } = await db.directoryEntity.deleteMany({
      where: { id: organizationId, publishedAt: null },
    });
    if (count) continue;
    await db.organizationMember.deleteMany({ where: { organizationId } });
    await db.organizationInvite.deleteMany({ where: { organizationId } });
    await db.organization.update({
      where: { entityId: organizationId },
      data: {
        claimState: 'UNCLAIMED',
        pendingChange: Prisma.DbNull,
        pendingChangeAt: null,
      },
    });
    await enqueueEntityChanged(db, organizationId);
  }
  for (const { organizationId } of claims)
    await settleClaimState(db, organizationId);
}

/**
 * Removes what identifies a person and cannot be undone. The empty account row
 * stays, because payments and cases point to it. Messages named in a report stay
 * with that report.
 */
export async function eraseAccount(
  db: Db,
  userId: string,
  actor: Pick<
    Prisma.AuditLogUncheckedCreateInput,
    'actorType' | 'actorId' | 'requestId'
  >,
): Promise<void> {
  await db.$queryRaw`SELECT 1 FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  const openCases = await db.moderationCase.count({
    where: {
      status: OPEN_CASE,
      OR: [
        { subjectUserId: userId },
        { subjectEntity: { profile: { userId } } },
      ],
    },
  });
  if (openCases)
    throw new Problem(
      409,
      'OPEN_CASE',
      'An abuse case about this account is open. Close it first',
    );
  // Codes hold the number too.
  const { phoneHash } = await db.user.findUniqueOrThrow({
    where: { id: userId },
  });
  if (phoneHash) await db.otpChallenge.deleteMany({ where: { phoneHash } });
  await db.profileView.deleteMany({ where: { viewerId: userId } });
  await db.userSession.deleteMany({ where: { userId } });
  await db.userCredential.deleteMany({ where: { userId } });
  await db.notification.deleteMany({ where: { userId } });
  await db.riskSignal.deleteMany({ where: { userId } });
  await db.contactGroup.deleteMany({ where: { ownerId: userId } });
  await db.contactPermission.deleteMany({
    where: { OR: [{ grantorId: userId }, { granteeId: userId }] },
  });
  await db.message.deleteMany({
    where: { senderId: userId, abuseReports: { none: {} } },
  });
  await db.contactRequest.updateMany({
    where: { requesterId: userId },
    data: { message: null },
  });
  await db.verificationRecord.deleteMany({ where: { userId } });
  await leaveBusinesses(db, userId, phoneHash);
  // Takes the profile, its fields and its contact channels along.
  await db.directoryEntity.deleteMany({ where: { profile: { userId } } });
  const now = new Date();
  await db.consentRecord.updateMany({
    where: { userId, status: 'GRANTED' },
    data: { status: 'WITHDRAWN', withdrawnAt: now },
  });
  await db.user.update({
    where: { id: userId },
    data: {
      phoneCiphertext: null,
      phoneHash: null,
      emailCiphertext: null,
      emailHash: null,
      homeLocationId: null,
      status: 'DELETED',
      deletedAt: now,
    },
  });
  await db.auditLog.create({
    data: {
      ...actor,
      action: 'user.erased',
      objectType: 'user',
      objectId: userId,
    },
  });
}
