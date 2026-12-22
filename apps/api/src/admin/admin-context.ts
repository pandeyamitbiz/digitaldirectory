import type { Prisma } from '../generated/prisma/client.js';
import type { Permission } from './roles.js';

/** Permissions that still make sense inside one district or department. */
const SCOPABLE = new Set<Permission>([
  'dashboard.view',
  'listing.view',
  'listing.edit',
  'listing.publish',
  'emergency.edit',
]);

export interface Grant {
  role: string;
  permissions: Set<string>;
  /** Set when the role covers one place or one department only. */
  locationPath?: string;
  departmentId?: string;
}

/** The signed-in administrator of a request. */
export class AdminContext {
  constructor(
    readonly id: string,
    readonly fullName: string,
    readonly sessionId: string,
    readonly grants: Grant[],
    readonly requestId: string,
  ) {}

  private grantsFor(permission: Permission): Grant[] {
    return this.grants.filter(
      (g) =>
        g.permissions.has(permission) &&
        (SCOPABLE.has(permission) || (!g.locationPath && !g.departmentId)),
    );
  }

  can(permission: Permission): boolean {
    return this.grantsFor(permission).length > 0;
  }

  /** The listings this person may use a permission on. */
  entityScope(permission: Permission): Prisma.DirectoryEntityWhereInput {
    const grants = this.grantsFor(permission);
    if (grants.some((g) => !g.locationPath && !g.departmentId)) return {};
    return {
      OR: grants.map((g) => ({
        AND: [
          g.locationPath
            ? { location: { path: { startsWith: g.locationPath } } }
            : {},
          g.departmentId
            ? {
                OR: [
                  { id: g.departmentId },
                  { designation: { departmentId: g.departmentId } },
                ],
              }
            : {},
        ],
      })),
    };
  }
}
