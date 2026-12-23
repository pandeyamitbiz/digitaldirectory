import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { requireAdult, type UserContext } from '../account/user-context.js';
import { OPEN_VERIFICATION } from '../admin/case-state.js';
import { encryptField } from '../admin/secrets.js';
import { notFound, Problem } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { CONFIG, type AppEnv } from '../config.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { refuseContactDetails } from '../people/profile-input.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_OPEN = 5;

export const verificationSubmit = z.strictObject({
  entityId: uuid,
  type: z.enum(['BUSINESS', 'CREDENTIAL']),
  /** What the badge will say, such as "Nursing registration". */
  scope: z.string().trim().min(3).max(120),
  issuer: z.string().trim().min(2).max(200),
  reference: z.string().trim().min(2).max(100),
  note: z.string().trim().max(1000).optional(),
});

/** Listings this person may ask a badge for: their own profile, or a business they own. */
const ownedBy = (userId: string) =>
  ({
    OR: [
      { type: 'PROFILE', profile: { userId } },
      {
        type: 'ORGANIZATION',
        organization: {
          claimState: 'CLAIMED',
          organizationMembers: {
            some: { userId, role: 'OWNER', status: 'ACTIVE' },
          },
        },
      },
    ],
  }) satisfies Prisma.DirectoryEntityWhereInput;

/** Asking for a badge. The person names a number that an officer looks up with the issuer. */
@Injectable()
export class BadgeService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  async submit(user: UserContext, input: z.infer<typeof verificationSubmit>) {
    requireAdult(user);
    const { entityId, type, scope, ...proof } = input;
    // The scope is shown in public once the badge is given.
    refuseContactDetails({ scope });
    return this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      const entity = await db.directoryEntity.findFirst({
        where: { AND: [ownedBy(user.id), { id: entityId }] },
      });
      if (!entity) throw notFound();
      if (type === 'BUSINESS' && entity.type === 'PROFILE')
        throw new Problem(
          400,
          'VALIDATION_FAILED',
          'A person cannot have a business badge',
        );
      const open = await db.verificationRecord.findMany({
        where: { entity: ownedBy(user.id), status: OPEN_VERIFICATION },
      });
      if (
        open.some(
          (v) =>
            v.entityId === entityId &&
            v.scope.toLowerCase() === scope.toLowerCase(),
        )
      )
        throw new Problem(
          409,
          'ALREADY_PENDING',
          'We are already checking this',
        );
      if (open.length >= MAX_OPEN)
        throw new Problem(
          409,
          'TOO_MANY',
          'Wait until we have checked what you sent',
        );
      return view(
        await db.verificationRecord.create({
          data: {
            entityId,
            type,
            scope,
            method: 'pending',
            proofCiphertext: encryptField(
              JSON.stringify(proof),
              this.config.FIELD_ENCRYPTION_KEY,
            ),
          },
          include,
        }),
      );
    });
  }

  async list(user: UserContext) {
    const rows = await this.prisma.verificationRecord.findMany({
      where: { entity: ownedBy(user.id) },
      include,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
    return { items: rows.map(view) };
  }
}

const include = { entity: true } satisfies Prisma.VerificationRecordInclude;

const view = (
  v: Prisma.VerificationRecordGetPayload<{ include: typeof include }>,
) =>
  compact({
    id: v.id,
    entityId: v.entityId,
    entityName: v.entity?.displayName,
    type: v.type,
    scope: v.scope,
    method: v.method === 'pending' ? undefined : v.method,
    status: v.status,
    decisionReason: v.decisionReason,
    submittedAt: v.createdAt.toISOString(),
    verifiedAt: v.verifiedAt?.toISOString(),
    expiresAt: v.expiresAt?.toISOString(),
  });
