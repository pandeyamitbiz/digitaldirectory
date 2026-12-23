import type { UserContext } from '../account/user-context.js';
import { notFound, Problem } from '../common/problem.js';
import type { Prisma } from '../generated/prisma/client.js';
import type {
  OrgMemberRole,
  RequestPurpose,
} from '../generated/prisma/enums.js';

type Db = Prisma.TransactionClient;

/** Who may do what for a business. Staff only answer customers. */
export const ANYONE: OrgMemberRole[] = ['OWNER', 'MANAGER', 'STAFF'];
export const EDITORS: OrgMemberRole[] = ['OWNER', 'MANAGER'];
export const OWNERS: OrgMemberRole[] = ['OWNER'];

export const ENQUIRY_PURPOSES: RequestPurpose[] = [
  'HIRE_SERVICE',
  'PROFESSIONAL_ENQUIRY',
];

/** A representative whose own account works. */
export const atWork = {
  status: 'ACTIVE',
  user: { status: 'ACTIVE' },
} satisfies Prisma.OrganizationMemberWhereInput;

/** A business that customers can write to: public, claimed, and with someone to answer. */
export const answersCustomers = {
  type: 'ORGANIZATION',
  status: 'PUBLISHED',
  organization: {
    claimState: 'CLAIMED',
    organizationMembers: { some: atWork },
  },
} satisfies Prisma.DirectoryEntityWhereInput;

/** The role of this person in a business. Everyone else gets 404, also for a listing that exists. */
export async function requireRole(
  db: Db,
  user: UserContext,
  organizationId: string,
  roles: OrgMemberRole[],
) {
  const member = await db.organizationMember.findFirst({
    where: { organizationId, userId: user.id, status: 'ACTIVE' },
  });
  if (!member) throw notFound();
  if (!roles.includes(member.role))
    throw new Problem(
      403,
      'ROLE_NOT_ALLOWED',
      'Your role in this business does not allow this',
    );
  return member.role;
}

export async function lockBusiness(db: Db, id: string): Promise<void> {
  await db.$queryRaw`SELECT 1 FROM organizations WHERE entity_id = ${id}::uuid FOR UPDATE`;
}

/** Notes what a representative did, next to what administrators do. */
export async function auditOwner(
  db: Db,
  user: UserContext,
  action: string,
  objectId: string,
  metadata?: Prisma.InputJsonObject,
): Promise<void> {
  await db.auditLog.create({
    data: {
      actorType: 'USER',
      actorId: user.id,
      requestId: user.requestId,
      action,
      objectType: 'directory_entity',
      objectId,
      metadata,
    },
  });
}

/** Where the app shows what customers wrote. */
export const enquiriesPath = (organizationId: string) =>
  `/account/businesses/${organizationId}/enquiries`;
