import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { PRIVACY_DUE_MS } from '../admin/privacy.service.js';
import { OPEN_PRIVACY } from '../admin/case-state.js';
import { maskPhone } from '../admin/private-values.js';
import { decryptField } from '../admin/secrets.js';
import { badField, Problem } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { CONFIG, type AppEnv } from '../config.js';
import { compact, locationRef } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrivacyRequestType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hideProfiles } from './consent.service.js';
import { DAY_MS, requestQuota } from './limits.js';
import { SignInCodeService } from './sign-in-code.service.js';
import type { UserContext } from './user-context.js';

/** Time to change one's mind after asking for deletion. */
export const DELETION_WAIT_MS = 7 * DAY_MS;

export const accountUpdate = z.object({
  preferredLocale: z.enum(['en', 'hi']).optional(),
  homeLocationId: uuid.optional(),
  adultDeclared: z.boolean().optional(),
});
export const deletionInput = z.object({
  challengeId: uuid,
  code: z.string().regex(/^\d{6}$/),
  reason: z.string().trim().max(500).optional(),
});
export const privacyRequestInput = z.object({
  type: z.enum(PrivacyRequestType),
  details: z.string().trim().max(2000).optional(),
});

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: SignInCodeService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  async get(user: UserContext) {
    const [row, quota] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { homeLocation: true },
      }),
      requestQuota(this.prisma, user),
    ]);
    return compact({
      id: row.id,
      phoneMasked:
        row.phoneCiphertext &&
        maskPhone(
          decryptField(row.phoneCiphertext, this.config.FIELD_ENCRYPTION_KEY),
        ),
      preferredLocale: row.preferredLocale,
      trustTier: row.trustTier,
      adultDeclared: row.adultDeclaredAt !== null,
      homeLocation: row.homeLocation && locationRef(row.homeLocation),
      requestsLeftToday: quota.left,
    });
  }

  async update(user: UserContext, input: z.infer<typeof accountUpdate>) {
    const { adultDeclared, homeLocationId, preferredLocale } = input;
    if (
      homeLocationId &&
      !(await this.prisma.location.findUnique({
        where: { id: homeLocationId },
      }))
    )
      throw badField('homeLocationId', 'Unknown place');
    await this.prisma.$transaction(async (db) => {
      await db.user.update({
        where: { id: user.id },
        data: { homeLocationId, preferredLocale },
      });
      if (adultDeclared === true)
        await db.user.updateMany({
          where: { id: user.id, adultDeclaredAt: null },
          data: { adultDeclaredAt: new Date() },
        });
      if (adultDeclared === false) {
        await db.user.update({
          where: { id: user.id },
          data: { adultDeclaredAt: null },
        });
        await hideProfiles(db, user.id);
      }
    });
    return this.get(user);
  }

  /** Hides the person at once. The worker erases the account after the waiting time. */
  async requestDeletion(
    user: UserContext,
    input: z.infer<typeof deletionInput>,
  ) {
    const { phoneHash } = await this.codes.confirm(
      input.challengeId,
      input.code,
      'ACCOUNT_DELETION',
    );
    const now = new Date();
    return this.prisma.$transaction(async (db) => {
      // The code must have gone to the number of this very account.
      const { count } = await db.user.updateMany({
        where: { id: user.id, phoneHash },
        data: { status: 'DELETION_PENDING', deletionRequestedAt: now },
      });
      if (!count) throw new Problem(400, 'OTP_INVALID', 'The code is wrong');
      await hideProfiles(db, user.id);
      await db.userSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      });
      const request = await db.privacyRequest.create({
        data: {
          userId: user.id,
          type: 'ERASURE',
          // The code already proved who is asking.
          status: 'IN_PROGRESS',
          details: input.reason,
          dueAt: new Date(now.getTime() + PRIVACY_DUE_MS),
        },
      });
      await db.auditLog.create({
        data: {
          actorType: 'USER',
          actorId: user.id,
          requestId: user.requestId,
          action: 'user.deletion_requested',
          objectType: 'user',
          objectId: user.id,
        },
      });
      return {
        requestId: request.id,
        scheduledFor: new Date(now.getTime() + DELETION_WAIT_MS).toISOString(),
        retained: ['CONSENT_HISTORY', 'SECURITY_LOG', 'REPORTED_MESSAGES'],
      };
    });
  }

  async privacyRequests(user: UserContext) {
    const rows = await this.prisma.privacyRequest.findMany({
      where: { userId: user.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
    return { items: rows.map(privacyView) };
  }

  async askPrivacy(
    user: UserContext,
    { type, details }: z.infer<typeof privacyRequestInput>,
  ) {
    return this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      if (
        await db.privacyRequest.count({
          where: { userId: user.id, type, status: OPEN_PRIVACY },
        })
      )
        throw new Problem(
          409,
          'ALREADY_OPEN',
          'You already have an open request of this kind',
        );
      return privacyView(
        await db.privacyRequest.create({
          data: {
            userId: user.id,
            type,
            details,
            dueAt: new Date(Date.now() + PRIVACY_DUE_MS),
          },
        }),
      );
    });
  }
}

const privacyView = (r: Prisma.PrivacyRequestGetPayload<object>) =>
  compact({
    id: r.id,
    type: r.type,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    dueAt: r.dueAt.toISOString(),
    resolution: r.resolution,
  });
