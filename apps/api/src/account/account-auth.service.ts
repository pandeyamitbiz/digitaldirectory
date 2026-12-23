import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { hashToken, newToken, encryptField } from '../admin/secrets.js';
import { notFound, Problem } from '../common/problem.js';
import { CONFIG, type AppEnv } from '../config.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SignInCodeService } from './sign-in-code.service.js';
import { newAccessToken, readAccessToken } from './tokens.js';
import type { UserContext } from './user-context.js';

type Db = Prisma.TransactionClient;

const REFRESH_LIFETIME = 30 * 24 * 60 * 60 * 1000;

export const sessionExpired = () =>
  new Problem(401, 'SESSION_EXPIRED', 'Sign in again');

export interface Device {
  deviceName?: string;
  platform: string;
}

/**
 * Sign-in for the public. A device keeps one session id for its whole life; each
 * refresh adds a row with a new token, so an old token is recognised when it returns.
 */
@Injectable()
export class AccountAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: SignInCodeService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  async signIn(challengeId: string, code: string, device: Device) {
    const { phone, phoneHash } = await this.codes.confirm(
      challengeId,
      code,
      'LOGIN',
    );
    return this.prisma.$transaction(async (db) => {
      const now = new Date();
      const { count } = await db.user.createMany({
        data: {
          phoneHash,
          phoneCiphertext: encryptField(
            phone,
            this.config.FIELD_ENCRYPTION_KEY,
          ),
          phoneVerifiedAt: now,
          trustTier: 'NEWLY_VERIFIED',
        },
        // Two devices may sign in with a new number at the same moment.
        skipDuplicates: true,
      });
      const user = await db.user.findUniqueOrThrow({ where: { phoneHash } });
      if (user.status === 'SUSPENDED')
        throw new Problem(
          403,
          'ACCOUNT_SUSPENDED',
          'This account is suspended. Contact support.',
        );
      if (user.status === 'DELETION_PENDING') await keepAccount(db, user.id);
      return {
        ...(await this.issue(db, user.id, randomUUID(), device)),
        isNewAccount: count > 0,
        mfaRequired: false,
      };
    });
  }

  async refresh(refreshToken: string) {
    const refreshTokenHash = hashToken(refreshToken);
    const now = new Date();
    const pair = await this.prisma.$transaction(async (db) => {
      const { count } = await db.userSession.updateMany({
        where: { refreshTokenHash, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now },
      });
      if (!count) return null;
      const old = await db.userSession.findUniqueOrThrow({
        where: { refreshTokenHash },
      });
      return this.issue(db, old.userId, old.familyId, {
        deviceName: old.deviceName ?? undefined,
        platform: old.platform,
      });
    });
    if (pair) return { ...pair, isNewAccount: false, mfaRequired: false };
    // A token that was already used may be stolen, so the whole device is signed out.
    const reused = await this.prisma.userSession.findUnique({
      where: { refreshTokenHash },
    });
    if (reused) await this.end(reused.userId, reused.familyId);
    throw sessionExpired();
  }

  async authenticate(
    token: string,
    requestId: string,
  ): Promise<UserContext | null> {
    const sessionId = readAccessToken(token, this.config.ACCOUNT_SECRET);
    if (!sessionId) return null;
    const session = await this.prisma.userSession.findFirst({
      where: {
        familyId: sessionId,
        revokedAt: null,
        user: { status: { in: ['ACTIVE', 'RESTRICTED'] } },
      },
      include: { user: true },
    });
    if (!session) return null;
    const { user } = session;
    return {
      id: user.id,
      sessionId,
      status: user.status,
      trustTier: user.trustTier,
      isAdult: user.adultDeclaredAt !== null,
      requestId,
    };
  }

  async sessions(user: UserContext) {
    const rows = await this.prisma.userSession.findMany({
      where: {
        userId: user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { lastUsedAt: 'desc' },
    });
    return {
      items: rows.map((s) =>
        compact({
          id: s.familyId,
          deviceName: s.deviceName,
          platform: s.platform,
          lastUsedAt: s.lastUsedAt.toISOString(),
          isCurrent: s.familyId === user.sessionId,
        }),
      ),
    };
  }

  async signOut(userId: string, sessionId: string) {
    if (!(await this.end(userId, sessionId))) throw notFound();
  }

  private async end(userId: string, familyId: string) {
    const { count } = await this.prisma.userSession.updateMany({
      where: { userId, familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count;
  }

  private async issue(
    db: Db,
    userId: string,
    familyId: string,
    device: Device,
  ) {
    const refreshToken = newToken();
    await db.userSession.create({
      data: {
        userId,
        familyId,
        refreshTokenHash: hashToken(refreshToken),
        ...device,
        expiresAt: new Date(Date.now() + REFRESH_LIFETIME),
      },
    });
    return {
      ...newAccessToken(familyId, this.config.ACCOUNT_SECRET),
      refreshToken,
    };
  }
}

/** Signing in during the waiting time cancels a deletion. The profile stays hidden. */
async function keepAccount(db: Db, userId: string) {
  await db.user.update({
    where: { id: userId },
    data: { status: 'ACTIVE', deletionRequestedAt: null },
  });
  await db.privacyRequest.updateMany({
    where: { userId, type: 'ERASURE', status: 'IN_PROGRESS' },
    data: {
      status: 'REJECTED',
      resolution: 'Cancelled: the person signed in again',
      completedAt: new Date(),
    },
  });
  await db.auditLog.create({
    data: {
      actorType: 'USER',
      actorId: userId,
      action: 'user.deletion_cancelled',
      objectType: 'user',
      objectId: userId,
    },
  });
}
