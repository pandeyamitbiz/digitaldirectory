import type { PrismaClient } from '../generated/prisma/client.js';

/** Every permission the portal checks today. docs: 02-admin-crm.md, "Who can do what". */
export const PERMISSIONS = {
  'dashboard.view': 'See totals and queues',
  'analytics.view': 'See search and usage figures',
  'listing.view': 'See listings with their history',
  'listing.edit': 'Create, change and check listings',
  'listing.publish': 'Publish or suspend listings and apply imports',
  'emergency.edit': 'Change emergency details',
  'emergency.approve': 'Approve emergency numbers',
  'data.import': 'Manage sources and imports',
  'taxonomy.edit': 'Manage places, categories and skills',
  'verification.review': 'Decide verifications and business claims',
  'moderation.review': 'Work on abuse cases',
  'fraud.view': 'See risk signals and abuse limits',
  'fraud.configure': 'Change trust levels and abuse limits',
  'user.view': 'See accounts with masked details',
  'user.restrict': 'Restrict, suspend and restore accounts',
  'pii.reveal': 'Show one private detail for an open case',
  'privacy.manage': 'Handle privacy requests and consent records',
  'content.edit': 'Edit help pages and policies',
  'notification.manage': 'Edit message templates',
  'community.manage': 'Manage communities',
  'billing.view': 'See plans, subscriptions and payments',
  'billing.edit': 'Change the price list',
  'rbac.manage': 'Manage administrators and roles',
  'audit.view': 'Read the audit log',
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const SUPER_ADMIN = 'super_admin';

/**
 * Left out of the super administrator on purpose: this role runs the platform
 * and does not read private cases. Whoever also reviews cases gets that role
 * too, and the grant is in the audit log.
 */
const NOT_SUPER: Permission[] = [
  'verification.review',
  'moderation.review',
  'pii.reveal',
  'privacy.manage',
  'billing.view',
  'billing.edit',
];

/** The roles every installation starts with. */
export const ROLES: Record<
  string,
  { name: string; permissions: Permission[] }
> = {
  super_admin: {
    name: 'Super administrator',
    permissions: (Object.keys(PERMISSIONS) as Permission[]).filter(
      (p) => !NOT_SUPER.includes(p),
    ),
  },
  government_admin: {
    name: 'Government administrator',
    permissions: [
      'dashboard.view',
      'listing.view',
      'listing.edit',
      'listing.publish',
      'emergency.edit',
    ],
  },
  verification_officer: {
    name: 'Verification officer',
    permissions: [
      'dashboard.view',
      'listing.view',
      'listing.publish',
      'emergency.approve',
      'verification.review',
      'pii.reveal',
    ],
  },
  moderator: {
    name: 'Moderator',
    permissions: [
      'dashboard.view',
      'listing.view',
      'moderation.review',
      'fraud.view',
      'user.view',
      'user.restrict',
      'pii.reveal',
    ],
  },
  support_agent: {
    name: 'Support agent',
    permissions: ['dashboard.view', 'listing.view', 'user.view'],
  },
  privacy_officer: {
    name: 'Privacy officer',
    permissions: [
      'dashboard.view',
      'analytics.view',
      'user.view',
      'pii.reveal',
      'privacy.manage',
      'content.edit',
      'audit.view',
    ],
  },
  finance_admin: {
    name: 'Finance administrator',
    permissions: [
      'dashboard.view',
      'analytics.view',
      'billing.view',
      'billing.edit',
    ],
  },
};

/**
 * Adds missing roles and permissions. A role that exists keeps what an
 * administrator set in the portal: it only gains permissions that are new in
 * this version. The super administrator always matches the table above.
 */
export async function syncRoles(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(async (db) => {
    const known = new Set(
      (await db.adminPermission.findMany()).map((p) => p.key),
    );
    for (const [key, description] of Object.entries(PERMISSIONS)) {
      await db.adminPermission.upsert({
        where: { key },
        create: { key, description },
        update: { description },
      });
    }
    const ids = new Map(
      (await db.adminPermission.findMany()).map((p) => [p.key, p.id]),
    );
    for (const [key, { name, permissions }] of Object.entries(ROLES)) {
      const existing = await db.adminRole.findUnique({ where: { key } });
      const role =
        existing ?? (await db.adminRole.create({ data: { key, name } }));
      const complete = !existing || key === SUPER_ADMIN;
      if (key === SUPER_ADMIN)
        await db.adminRolePermission.deleteMany({ where: { roleId: role.id } });
      await db.adminRolePermission.createMany({
        data: permissions
          .filter((p) => complete || !known.has(p))
          .map((p) => ({ roleId: role.id, permissionId: ids.get(p)! })),
        skipDuplicates: true,
      });
    }
  });
}
