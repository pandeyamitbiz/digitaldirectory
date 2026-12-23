import { OPEN_CASE } from '../admin/case-state.js';
import { Problem } from '../common/problem.js';
import type { Prisma } from '../generated/prisma/client.js';

type Db = Prisma.TransactionClient;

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
