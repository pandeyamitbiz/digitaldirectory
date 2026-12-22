import type { PrismaClient } from '../generated/prisma/client.js';

/** Every permission the portal checks today. docs: 02-admin-crm.md, "Who can do what". */
export const PERMISSIONS = {
  'dashboard.view': 'See totals and queues',
  'listing.view': 'See listings with their history',
  'listing.edit': 'Create, change and check listings',
  'listing.publish': 'Publish or suspend listings and apply imports',
  'emergency.edit': 'Change emergency details',
  'emergency.approve': 'Approve emergency numbers',
  'data.import': 'Manage sources and imports',
  'audit.view': 'Read the audit log',
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ROLES: Record<
  string,
  { name: string; permissions: Permission[] }
> = {
  super_admin: {
    name: 'Super administrator',
    permissions: Object.keys(PERMISSIONS) as Permission[],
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
    ],
  },
  moderator: {
    name: 'Moderator',
    permissions: ['dashboard.view', 'listing.view'],
  },
  support_agent: {
    name: 'Support agent',
    permissions: ['dashboard.view', 'listing.view'],
  },
  privacy_officer: {
    name: 'Privacy officer',
    permissions: ['dashboard.view', 'audit.view'],
  },
  finance_admin: {
    name: 'Finance administrator',
    permissions: ['dashboard.view'],
  },
};

/** Makes the database match the table above. */
export async function syncRoles(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(async (db) => {
    for (const [key, description] of Object.entries(PERMISSIONS)) {
      await db.adminPermission.upsert({
        where: { key },
        create: { key, description },
        update: { description },
      });
    }
    for (const [key, { name, permissions }] of Object.entries(ROLES)) {
      const role = await db.adminRole.upsert({
        where: { key },
        create: { key, name },
        update: { name },
      });
      await db.adminRolePermission.deleteMany({ where: { roleId: role.id } });
      const granted = await db.adminPermission.findMany({
        where: { key: { in: permissions } },
      });
      await db.adminRolePermission.createMany({
        data: granted.map((p) => ({ roleId: role.id, permissionId: p.id })),
      });
    }
  });
}
