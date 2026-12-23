import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { Locale } from '../common/locale.js';
import { notFound, Problem } from '../common/problem.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { ConsentPurpose } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import type { UserContext } from './user-context.js';

type Db = Prisma.TransactionClient;

export const NOTICE = 'privacy-notice';

/**
 * Permissions a person gives on their own. The others come with an action, such
 * as showing a field, and are recorded there.
 */
export const consentInput = z.object({
  purpose: z.enum(['COMMERCIAL_CONTACT', 'MARKETING']),
  scope: z.object({}).default({}),
  policyVersion: z.string().max(50),
  locale: z.enum(['en', 'hi']),
});

@Injectable()
export class ConsentService {
  constructor(private readonly prisma: PrismaService) {}

  /** The newest version in force, in the asked language when it exists. */
  async policy(key: string, locale: Locale, db: Db = this.prisma) {
    const inForce = { key, effectiveAt: { lte: new Date() } };
    const newest = await db.policyDocument.findFirst({
      where: inForce,
      orderBy: [{ effectiveAt: 'desc' }, { createdAt: 'desc' }],
    });
    if (!newest) return null;
    const texts = await db.policyDocument.findMany({
      where: { ...inForce, version: newest.version },
    });
    return (
      texts.find((t) => t.locale === locale) ??
      texts.find((t) => t.locale === 'en') ??
      newest
    );
  }

  async readPolicy(key: string, locale: Locale) {
    const policy = await this.policy(key, locale);
    if (!policy) throw notFound();
    const { version, body, effectiveAt } = policy;
    return {
      key,
      version,
      locale: policy.locale,
      body,
      effectiveAt: effectiveAt.toISOString(),
    };
  }

  /** The notice the person just read. An older one is refused, so nobody agrees to a text they did not see. */
  async noticeId(db: Db, version: string, locale: Locale): Promise<string> {
    const notice = await this.policy(NOTICE, locale, db);
    if (notice?.version !== version)
      throw new Problem(
        409,
        'NOTICE_CHANGED',
        'The privacy notice has changed. Read it again first.',
      );
    return notice.id;
  }

  async list(user: UserContext) {
    const rows = await this.prisma.consentRecord.findMany({
      where: { userId: user.id },
      include: { policy: true },
      orderBy: [{ grantedAt: 'desc' }, { id: 'desc' }],
      take: 500,
    });
    return { items: rows.map(view) };
  }

  give(user: UserContext, input: z.infer<typeof consentInput>) {
    return this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      const policyId = await this.noticeId(
        db,
        input.policyVersion,
        input.locale,
      );
      const id =
        (
          await db.consentRecord.findFirst({
            where: {
              userId: user.id,
              purpose: input.purpose,
              status: 'GRANTED',
            },
          })
        )?.id ?? (await grant(db, user.id, input.purpose, {}, policyId));
      return view(
        await db.consentRecord.findUniqueOrThrow({
          where: { id },
          include: { policy: true },
        }),
      );
    });
  }

  /** Withdrawing also ends what the permission allowed. */
  async withdraw(user: UserContext, id: string) {
    await this.prisma.$transaction(async (db) => {
      const record = await db.consentRecord.findFirst({
        where: { id, userId: user.id },
      });
      if (!record) throw notFound();
      if (record.status !== 'GRANTED') return;
      if (record.purpose === 'DISCOVERABILITY') {
        const { profileId } = record.scope as { profileId?: string };
        await hideProfiles(db, user.id, profileId);
      }
      await endConsents(db, [id]);
    });
  }
}

export async function grant(
  db: Db,
  userId: string,
  purpose: ConsentPurpose,
  scope: Prisma.InputJsonObject,
  policyId: string,
): Promise<string> {
  const { id } = await db.consentRecord.create({
    data: { userId, purpose, scope, policyId, source: 'app' },
  });
  return id;
}

/** Marks consents as withdrawn, hides the fields and stops the sharing that rest on them. */
export async function endConsents(db: Db, ids: string[]): Promise<void> {
  if (!ids.length) return;
  const now = new Date();
  await db.consentRecord.updateMany({
    where: { id: { in: ids }, status: 'GRANTED' },
    data: { status: 'WITHDRAWN', withdrawnAt: now },
  });
  await db.contactPermission.updateMany({
    where: { consentRecordId: { in: ids }, revokedAt: null },
    data: { revokedAt: now },
  });
  const hidden = await db.profileField.findMany({
    where: { consentRecordId: { in: ids } },
  });
  await db.profileField.updateMany({
    where: { consentRecordId: { in: ids } },
    data: { visibility: 'PRIVATE', consentRecordId: null },
  });
  // Nobody can be found without a name.
  for (const { profileId } of hidden.filter(
    (f) => f.fieldKey === 'DISPLAY_NAME',
  ))
    await unlist(db, profileId);
  for (const profileId of new Set(hidden.map((f) => f.profileId)))
    await enqueueEntityChanged(db, profileId);
}

/** Takes a person out of the directory: one profile, or all of them. */
export async function hideProfiles(
  db: Db,
  userId: string,
  profileId?: string,
): Promise<void> {
  const profiles = await db.profile.findMany({
    where: { userId, entityId: profileId },
  });
  for (const { entityId } of profiles) await unlist(db, entityId);
}

async function unlist(db: Db, entityId: string) {
  await db.directoryEntity.updateMany({
    where: { id: entityId, status: 'PUBLISHED' },
    data: { status: 'DRAFT' },
  });
  await db.directoryEntity.update({
    where: { id: entityId },
    data: { isDiscoverable: false, version: { increment: 1 } },
  });
  await db.consentRecord.updateMany({
    where: {
      purpose: 'DISCOVERABILITY',
      status: 'GRANTED',
      scope: { path: ['profileId'], equals: entityId },
    },
    data: { status: 'WITHDRAWN', withdrawnAt: new Date() },
  });
  await enqueueEntityChanged(db, entityId);
}

const view = (
  c: Prisma.ConsentRecordGetPayload<{ include: { policy: true } }>,
) =>
  compact({
    id: c.id,
    purpose: c.purpose,
    scope: c.scope as object,
    policyVersion: c.policy.version,
    status: c.status,
    grantedAt: c.grantedAt.toISOString(),
    withdrawnAt: c.withdrawnAt?.toISOString(),
  });
