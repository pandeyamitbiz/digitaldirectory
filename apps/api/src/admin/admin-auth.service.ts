import { Inject, Injectable } from '@nestjs/common';
import { Problem } from '../common/problem.js';
import { CONFIG, type AppEnv } from '../config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminContext } from './admin-context.js';
import {
  decryptField,
  encryptField,
  hashPassword,
  hashToken,
  matchTotp,
  newToken,
  newTotpSecret,
  verifyPassword,
} from './secrets.js';

const MINUTE = 60_000;
/** Time to enter a code after the password. */
const PENDING_LIFETIME = 10 * MINUTE;
const IDLE_LIMIT = 30 * MINUTE;
const SESSION_LIFETIME = 12 * 60 * MINUTE;
const MAX_FAILURES = 5;
const LOCK_TIME = 15 * MINUTE;

/** One answer for a wrong email, a wrong password, a wrong code and a locked account. */
const signInFailed = () =>
  new Problem(
    401,
    'SIGN_IN_FAILED',
    'The details are wrong, or the account is locked for a while',
  );
export const sessionExpired = () =>
  new Problem(401, 'SESSION_EXPIRED', 'Sign in again');

@Injectable()
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  async login(email: string, password: string) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { email: email.toLowerCase() },
    });
    const correct = await verifyPassword(password, admin?.passwordHash);
    if (!admin || admin.status !== 'ACTIVE' || isLocked(admin))
      throw signInFailed();
    if (!correct) {
      await this.recordFailure(admin.id);
      throw signInFailed();
    }
    return this.startPendingSession(admin.id);
  }

  /** First sign-in: the setup code from the invitation sets the password and the authenticator. */
  async setup(setupCode: string, password: string) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { setupCodeHash: hashToken(setupCode) },
    });
    if (
      !admin?.setupExpiresAt ||
      admin.setupExpiresAt < new Date() ||
      admin.status !== 'INVITED'
    ) {
      throw new Problem(
        400,
        'SETUP_CODE_INVALID',
        'The setup code is wrong or has expired',
      );
    }
    const secret = newTotpSecret();
    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        passwordHash: await hashPassword(password),
        totpSecretCiphertext: encryptField(
          secret,
          this.config.FIELD_ENCRYPTION_KEY,
        ),
        totpLastStep: null,
      },
    });
    const label = encodeURIComponent(`Digital Directory:${admin.email}`);
    return {
      ...(await this.startPendingSession(admin.id)),
      totpSecret: secret,
      totpUri: `otpauth://totp/${label}?secret=${secret}&issuer=Digital%20Directory`,
    };
  }

  /** Swaps a password-only session for a full one. Also finishes a first sign-in. */
  async confirmCode(
    pendingToken: string | undefined,
    code: string,
    requestId: string,
  ) {
    const session = pendingToken
      ? await this.prisma.adminSession.findUnique({
          where: { tokenHash: hashToken(pendingToken) },
          include: { adminUser: true },
        })
      : null;
    if (!session || session.mfaPassedAt || session.expiresAt < new Date())
      throw sessionExpired();
    const { adminUser: admin } = session;
    if (
      admin.status === 'DISABLED' ||
      isLocked(admin) ||
      !admin.totpSecretCiphertext
    )
      throw signInFailed();
    const step = matchTotp(
      decryptField(
        admin.totpSecretCiphertext,
        this.config.FIELD_ENCRYPTION_KEY,
      ),
      code,
    );
    if (step === null) {
      await this.recordFailure(admin.id);
      throw signInFailed();
    }

    const token = newToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_LIFETIME);
    await this.prisma.$transaction(async (db) => {
      // Fails for a code that was already used, also when two requests race.
      const { count } = await db.adminUser.updateMany({
        where: {
          id: admin.id,
          OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }],
        },
        data: {
          totpLastStep: step,
          failedAttempts: 0,
          lockedUntil: null,
          lastLoginAt: now,
          status: 'ACTIVE',
          mfaEnrolledAt: admin.mfaEnrolledAt ?? now,
          setupCodeHash: null,
          setupExpiresAt: null,
        },
      });
      if (!count) throw signInFailed();
      // A new token, so the password-only one is worthless afterwards.
      await db.adminSession.update({
        where: { id: session.id },
        data: {
          tokenHash: hashToken(token),
          mfaPassedAt: now,
          lastSeenAt: now,
          expiresAt,
        },
      });
      await db.auditLog.create({
        data: {
          actorType: 'ADMIN',
          actorId: admin.id,
          action: 'admin.signed_in',
          objectType: 'admin_user',
          objectId: admin.id,
          requestId,
        },
      });
    });
    return { token, expiresAt: expiresAt.toISOString(), mfaRequired: false };
  }

  /** The administrator behind a token, or null. Counts as activity. */
  async authenticate(
    token: string | undefined,
    requestId: string,
  ): Promise<AdminContext | null> {
    if (!token) return null;
    const now = new Date();
    const session = await this.prisma.adminSession.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        adminUser: {
          include: {
            adminUserRolesAsAdminUser: {
              where: { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
              include: {
                scopeLocation: true,
                role: {
                  include: {
                    adminRolePermissions: { include: { permission: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    const idleSince = new Date(now.getTime() - IDLE_LIMIT);
    if (
      !session?.mfaPassedAt ||
      session.expiresAt < now ||
      session.lastSeenAt < idleSince
    )
      return null;
    const admin = session.adminUser;
    if (admin.status !== 'ACTIVE') return null;
    // One write a minute is enough to track activity.
    if (now.getTime() - session.lastSeenAt.getTime() > MINUTE) {
      await this.prisma.adminSession.updateMany({
        where: { id: session.id },
        data: { lastSeenAt: now },
      });
    }
    return new AdminContext(
      admin.id,
      admin.fullName,
      session.id,
      admin.adminUserRolesAsAdminUser.map((g) => ({
        role: g.role.key,
        permissions: new Set(
          g.role.adminRolePermissions.map((p) => p.permission.key),
        ),
        locationPath: g.scopeLocation?.path,
        departmentId: g.scopeDepartmentId ?? undefined,
      })),
      requestId,
    );
  }

  async logout(admin: AdminContext) {
    await this.prisma.adminSession.deleteMany({
      where: { id: admin.sessionId },
    });
  }

  private async startPendingSession(adminUserId: string) {
    const token = newToken();
    const expiresAt = new Date(Date.now() + PENDING_LIFETIME);
    await this.prisma.adminSession.deleteMany({
      where: { adminUserId, expiresAt: { lt: new Date() } },
    });
    await this.prisma.adminSession.create({
      data: { adminUserId, tokenHash: hashToken(token), expiresAt },
    });
    return { token, expiresAt: expiresAt.toISOString(), mfaRequired: true };
  }

  private async recordFailure(id: string) {
    const { failedAttempts } = await this.prisma.adminUser.update({
      where: { id },
      data: { failedAttempts: { increment: 1 } },
    });
    if (failedAttempts >= MAX_FAILURES) {
      await this.prisma.adminUser.update({
        where: { id },
        data: {
          failedAttempts: 0,
          lockedUntil: new Date(Date.now() + LOCK_TIME),
        },
      });
    }
  }
}

const isLocked = (admin: { lockedUntil: Date | null }) =>
  admin.lockedUntil !== null && admin.lockedUntil > new Date();
