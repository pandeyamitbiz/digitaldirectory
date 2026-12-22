import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AdminContext } from './admin-context.js';
import { badField, escapeLike } from './admin-listing.service.js';
import { audit } from './audit.js';
import { type Paging, pageOf } from './paging.js';
import { type Permission, PERMISSIONS, ROLES, SUPER_ADMIN } from './roles.js';
import { newSetup } from './setup-code.js';

type Db = Prisma.TransactionClient;

const grant = z.strictObject({
  roleKey: z.string().max(60),
  scopeLocationId: uuid.optional(),
  scopeDepartmentId: uuid.optional(),
  expiresAt: z.iso.datetime({ offset: true }).optional(),
});
const grants = z.array(grant).min(1, 'Choose a role').max(20);
const fullName = z.string().trim().min(2).max(200);

export const inviteInput = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email().max(200)),
  fullName,
  roles: grants,
});
export const adminChange = z.strictObject({
  fullName: fullName.optional(),
  roles: grants.optional(),
  status: z.enum(['ACTIVE', 'DISABLED']).optional(),
});

const permissions = z
  .array(z.enum(Object.keys(PERMISSIONS) as [Permission, ...Permission[]]))
  .min(1, 'Choose a permission')
  .max(100);
const roleName = z.string().trim().min(2).max(80);
export const roleInput = z.strictObject({
  key: z
    .string()
    .trim()
    .regex(/^[a-z][a-z_]{2,40}$/, 'Use small letters and _'),
  name: roleName,
  permissions,
});
export const roleChange = roleInput.omit({ key: true });

type GrantInput = z.infer<typeof grant>;

const accountInclude = {
  adminUserRolesAsAdminUser: {
    include: {
      role: true,
      scopeLocation: true,
      scopeDepartment: { include: { entity: true } },
    },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.AdminUserInclude;
type Account = Prisma.AdminUserGetPayload<{ include: typeof accountInclude }>;

const roleInclude = {
  adminRolePermissions: { include: { permission: true } },
  _count: { select: { adminUserRoles: true } },
} satisfies Prisma.AdminRoleInclude;
type RoleRow = Prisma.AdminRoleGetPayload<{ include: typeof roleInclude }>;

/** Administrators and what they may do. Nobody changes their own access. */
@Injectable()
export class AccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
  ) {}

  admins(filter: { q?: string }, paging: Paging) {
    const like = filter.q && {
      contains: escapeLike(filter.q),
      mode: 'insensitive' as const,
    };
    return pageOf(
      this.cursors,
      filter,
      paging,
      (window) =>
        this.prisma.adminUser.findMany({
          where: like ? { OR: [{ email: like }, { fullName: like }] } : {},
          include: accountInclude,
          orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
          ...window,
        }),
      accountView,
    );
  }

  async admin(id: string) {
    return accountView(await this.account(this.prisma, id));
  }

  /** The setup code is in this answer only. The database keeps its hash. */
  invite(admin: AdminContext, input: z.infer<typeof inviteInput>) {
    return this.prisma.$transaction(async (db) => {
      if (await db.adminUser.findUnique({ where: { email: input.email } }))
        throw new Problem(
          409,
          'ALREADY_INVITED',
          'This email already has an administrator account',
        );
      const { code, account } = newSetup();
      const { id } = await db.adminUser.create({
        data: { email: input.email, fullName: input.fullName, ...account },
      });
      await this.setGrants(db, admin, id, input.roles);
      await audit(db, admin, 'admin.invited', {
        objectType: 'admin_user',
        objectId: id,
        metadata: { roles: input.roles.map(compact) },
      });
      return {
        admin: accountView(await this.account(db, id)),
        setupCode: code,
        setupExpiresAt: account.setupExpiresAt.toISOString(),
      };
    });
  }

  /** For a lost phone or password. The old ones stop working at once. */
  reset(admin: AdminContext, id: string) {
    return this.change(admin, id, async (db) => {
      const { code, account } = newSetup();
      await db.adminUser.update({ where: { id }, data: account });
      await db.adminSession.deleteMany({ where: { adminUserId: id } });
      await audit(db, admin, 'admin.reset', {
        objectType: 'admin_user',
        objectId: id,
      });
      return {
        admin: accountView(await this.account(db, id)),
        setupCode: code,
        setupExpiresAt: account.setupExpiresAt.toISOString(),
      };
    });
  }

  update(admin: AdminContext, id: string, input: z.infer<typeof adminChange>) {
    return this.change(admin, id, async (db, before) => {
      if (input.status === 'ACTIVE' && !before.mfaEnrolledAt)
        throw new Problem(
          409,
          'SETUP_REQUIRED',
          'Give this person a new setup code instead',
        );
      await db.adminUser.update({
        where: { id },
        data: {
          fullName: input.fullName,
          status: input.status,
          ...(input.status === 'DISABLED' ? { setupCodeHash: null } : {}),
        },
      });
      if (input.status === 'DISABLED')
        await db.adminSession.deleteMany({ where: { adminUserId: id } });
      if (input.roles) await this.setGrants(db, admin, id, input.roles);
      await audit(
        db,
        admin,
        input.status === 'DISABLED' ? 'admin.disabled' : 'admin.updated',
        {
          objectType: 'admin_user',
          objectId: id,
          metadata: {
            before: accountView(before).roles.map((r) => r.roleKey),
            ...(input.roles ? { roles: input.roles.map(compact) } : {}),
          },
        },
      );
      return accountView(await this.account(db, id));
    });
  }

  async roles(admin: AdminContext) {
    const rows = await this.prisma.adminRole.findMany({
      include: roleInclude,
      orderBy: { name: 'asc' },
    });
    return {
      items: rows.map((r) => roleView(r, admin)),
      permissions: Object.entries(PERMISSIONS).map(([key, description]) => ({
        key,
        description,
      })),
    };
  }

  createRole(admin: AdminContext, input: z.infer<typeof roleInput>) {
    return this.prisma.$transaction(async (db) => {
      if (await db.adminRole.findUnique({ where: { key: input.key } }))
        throw new Problem(409, 'DUPLICATE', 'A role with this key exists');
      const role = await db.adminRole.create({
        data: { key: input.key, name: input.name },
      });
      return this.savePermissions(db, admin, role.id, input, 'role.created');
    });
  }

  updateRole(
    admin: AdminContext,
    id: string,
    input: z.infer<typeof roleChange>,
  ) {
    return this.prisma.$transaction(async (db) => {
      const role = await this.editableRole(db, admin, id);
      await db.adminRole.update({
        where: { id },
        data: { name: input.name },
      });
      await db.adminRolePermission.deleteMany({ where: { roleId: id } });
      return this.savePermissions(db, admin, id, input, 'role.updated', {
        before: roleView(role, admin).permissions,
      });
    });
  }

  deleteRole(admin: AdminContext, id: string) {
    return this.prisma.$transaction(async (db) => {
      const role = await this.editableRole(db, admin, id);
      if (role.key in ROLES)
        throw new Problem(
          409,
          'BUILT_IN_ROLE',
          'A built-in role cannot be deleted',
        );
      if (role._count.adminUserRoles)
        throw new Problem(
          409,
          'IN_USE',
          'Take this role away from its administrators first',
        );
      await db.adminRole.delete({ where: { id } });
      await audit(db, admin, 'role.deleted', {
        objectType: 'admin_role',
        objectId: id,
        metadata: { key: role.key },
      });
    });
  }

  private async savePermissions(
    db: Db,
    admin: AdminContext,
    roleId: string,
    input: z.infer<typeof roleChange>,
    action: string,
    metadata: object = {},
  ) {
    const granted = await db.adminPermission.findMany({
      where: { key: { in: input.permissions } },
    });
    await db.adminRolePermission.createMany({
      data: granted.map((p) => ({ roleId, permissionId: p.id })),
    });
    await audit(db, admin, action, {
      objectType: 'admin_role',
      objectId: roleId,
      metadata: { ...metadata, permissions: input.permissions },
    });
    return roleView(
      await db.adminRole.findUniqueOrThrow({
        where: { id: roleId },
        include: roleInclude,
      }),
      admin,
    );
  }

  private async editableRole(db: Db, admin: AdminContext, id: string) {
    const role = await db.adminRole.findUnique({
      where: { id },
      include: roleInclude,
    });
    if (!role) throw notFound();
    if (!isEditable(role.key, admin))
      throw new Problem(
        409,
        'ROLE_LOCKED',
        'The super administrator role and your own roles cannot be changed',
      );
    return role;
  }

  private change<T>(
    admin: AdminContext,
    id: string,
    apply: (db: Db, before: Account) => Promise<T>,
  ): Promise<T> {
    if (id === admin.id)
      throw new Problem(
        409,
        'OWN_ACCOUNT',
        'Someone else must change your account',
      );
    return this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM admin_users WHERE id = ${id}::uuid FOR UPDATE`;
      return apply(db, await this.account(db, id));
    });
  }

  private async account(db: Db, id: string): Promise<Account> {
    const account = await db.adminUser.findUnique({
      where: { id },
      include: accountInclude,
    });
    if (!account) throw notFound();
    return account;
  }

  private async setGrants(
    db: Db,
    admin: AdminContext,
    adminUserId: string,
    input: GrantInput[],
  ) {
    await db.adminUserRole.deleteMany({ where: { adminUserId } });
    for (const [i, g] of input.entries()) {
      const role = await db.adminRole.findUnique({
        where: { key: g.roleKey },
      });
      if (!role) throw badField(`roles.${i}.roleKey`, 'Unknown role');
      if (
        g.scopeLocationId &&
        !(await db.location.findUnique({ where: { id: g.scopeLocationId } }))
      )
        throw badField(`roles.${i}.scopeLocationId`, 'Unknown place');
      if (
        g.scopeDepartmentId &&
        !(await db.department.findUnique({
          where: { entityId: g.scopeDepartmentId },
        }))
      )
        throw badField(`roles.${i}.scopeDepartmentId`, 'Unknown office');
      await db.adminUserRole.create({
        data: {
          adminUserId,
          roleId: role.id,
          scopeLocationId: g.scopeLocationId,
          scopeDepartmentId: g.scopeDepartmentId,
          expiresAt: g.expiresAt,
          grantedById: admin.id,
        },
      });
    }
  }
}

const isEditable = (key: string, admin: AdminContext) =>
  key !== SUPER_ADMIN && !admin.grants.some((g) => g.role === key);

const accountView = (a: Account) =>
  compact({
    id: a.id,
    email: a.email,
    fullName: a.fullName,
    status: a.status,
    lastLoginAt: a.lastLoginAt?.toISOString(),
    roles: a.adminUserRolesAsAdminUser.map((g) =>
      compact({
        roleKey: g.role.key,
        roleName: g.role.name,
        scopeLocationId: g.scopeLocationId,
        scopeLocationName: g.scopeLocation?.name,
        scopeDepartmentId: g.scopeDepartmentId,
        scopeDepartmentName: g.scopeDepartment?.entity.displayName,
        expiresAt: g.expiresAt?.toISOString(),
      }),
    ),
  });

const roleView = (r: RoleRow, admin: AdminContext) => ({
  id: r.id,
  key: r.key,
  name: r.name,
  permissions: r.adminRolePermissions.map((p) => p.permission.key).toSorted(),
  holders: r._count.adminUserRoles,
  isBuiltIn: r.key in ROLES,
  isEditable: isEditable(r.key, admin),
});
