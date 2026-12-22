/**
 * Invites an administrator, or resets one who lost their phone. Prints a setup
 * code that works once, for 48 hours. Give it to the person directly.
 *   admin invite <email> <full name> <role>[,<role>] [--location <id>] [--department <id>]
 *   admin disable <email>
 */
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { ROLES, syncRoles } from '../admin/roles.js';
import { hashToken, newToken } from '../admin/secrets.js';
import { loadConfig } from '../config.js';
import { PrismaService } from '../prisma/prisma.service.js';

const SETUP_LIFETIME_MS = 48 * 60 * 60 * 1000;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { location: { type: 'string' }, department: { type: 'string' } },
});
const [command, givenEmail, fullName, roleList] = positionals;
const email = z.email().parse(givenEmail?.toLowerCase());
const prisma = new PrismaService(loadConfig());

try {
  if (command === 'invite') await invite();
  else if (command === 'disable') await disable();
  else
    throw new Error(
      'Use: admin invite <email> <full name> <role>[,<role>], or: admin disable <email>',
    );
} finally {
  await prisma.$disconnect();
}

async function invite() {
  const roles = roleList?.split(',') ?? [];
  if (!fullName || !roles.length || roles.some((r) => !(r in ROLES))) {
    throw new Error(
      `Give a full name and one or more of these roles: ${Object.keys(ROLES).join(', ')}`,
    );
  }
  await syncRoles(prisma);
  const code = newToken();
  await prisma.$transaction(async (db) => {
    const data = {
      fullName,
      status: 'INVITED' as const,
      setupCodeHash: hashToken(code),
      setupExpiresAt: new Date(Date.now() + SETUP_LIFETIME_MS),
      passwordHash: null,
      totpSecretCiphertext: null,
      totpLastStep: null,
      mfaEnrolledAt: null,
      failedAttempts: 0,
      lockedUntil: null,
    };
    const { id } = await db.adminUser.upsert({
      where: { email },
      create: { email, ...data },
      update: data,
    });
    await db.adminSession.deleteMany({ where: { adminUserId: id } });
    await db.adminUserRole.deleteMany({ where: { adminUserId: id } });
    for (const key of roles) {
      await db.adminUserRole.create({
        data: {
          adminUser: { connect: { id } },
          role: { connect: { key } },
          ...(values.location
            ? { scopeLocation: { connect: { id: values.location } } }
            : {}),
          ...(values.department
            ? { scopeDepartment: { connect: { entityId: values.department } } }
            : {}),
        },
      });
    }
    await db.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        action: 'admin.invited',
        objectType: 'admin_user',
        objectId: id,
        metadata: { roles, ...values },
      },
    });
  });
  console.log(`Setup code for ${email}, valid for 48 hours:\n${code}`);
}

async function disable() {
  await prisma.$transaction(async (db) => {
    const { id } = await db.adminUser.update({
      where: { email },
      data: { status: 'DISABLED', setupCodeHash: null },
    });
    await db.adminSession.deleteMany({ where: { adminUserId: id } });
    await db.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        action: 'admin.disabled',
        objectType: 'admin_user',
        objectId: id,
      },
    });
  });
  console.log(`${email} can no longer sign in.`);
}
