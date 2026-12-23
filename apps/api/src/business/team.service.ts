import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { DAY_MS } from '../account/limits.js';
import { requireAdult, type UserContext } from '../account/user-context.js';
import { OPEN_CLAIM } from '../admin/case-state.js';
import { maskPhone } from '../admin/private-values.js';
import { isOfficial } from '../admin/review.js';
import { decryptField, encryptField } from '../admin/secrets.js';
import { channelHash } from '../common/channel.js';
import { badField, notFound, Problem } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { CONFIG, type AppEnv } from '../config.js';
import { notify } from '../contact/notification.service.js';
import { requesterInclude, requesterRef } from '../contact/relations.js';
import { compact, guestVisible } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { OrgMemberRole } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ANYONE,
  auditOwner,
  lockBusiness,
  OWNERS,
  requireRole,
} from './access.js';
import { settleClaimState } from './claim-state.js';

type Db = Prisma.TransactionClient;

const INVITE_MS = 14 * DAY_MS;
const MAX_TEAM = 50;
const MAX_OPEN_CLAIMS = 3;

/** How an officer can check a claim without any file. */
export const CLAIM_METHODS = ['PUBLIC_PHONE', 'REGISTRATION', 'OTHER'] as const;

export const claimInput = z
  .strictObject({
    organizationId: uuid,
    method: z.enum(CLAIM_METHODS),
    /** GSTIN, Udyam or shop licence number. */
    reference: z.string().trim().max(100).optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .refine((c) => c.method !== 'REGISTRATION' || c.reference, {
    path: ['reference'],
    message: 'Write the registration number',
  })
  .refine((c) => c.method !== 'OTHER' || c.note, {
    path: ['note'],
    message: 'Say how we can check it',
  });
export const inviteInput = z.strictObject({
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  role: z.enum(OrgMemberRole),
});

const claimInclude = {
  organization: { include: { entity: true } },
} satisfies Prisma.BusinessClaimInclude;

/** Who speaks for a business: claims, representatives and invitations. */
@Injectable()
export class TeamService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  // ---------- Claims ----------

  /** Gives no access. An officer decides, also when two people claim the same business. */
  async claim(user: UserContext, input: z.infer<typeof claimInput>) {
    requireAdult(user);
    const { organizationId, ...proof } = input;
    return this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      await lockBusiness(db, organizationId);
      const entity = await db.directoryEntity.findFirst({
        where: {
          AND: [guestVisible, { id: organizationId, type: 'ORGANIZATION' }],
        },
        include: { organization: true, source: true, emergencyListing: true },
      });
      if (!entity) throw notFound();
      if (isOfficial(entity))
        throw new Problem(
          409,
          'OFFICIAL_LISTING',
          'Our team keeps this listing. It cannot be claimed.',
        );
      if (entity.organization!.claimState === 'CLAIMED')
        throw new Problem(
          409,
          'ALREADY_CLAIMED',
          'This business already has an owner',
        );
      const open = await db.businessClaim.findMany({
        where: { claimantId: user.id, status: OPEN_CLAIM },
      });
      if (open.some((c) => c.organizationId === organizationId))
        throw new Problem(
          409,
          'ALREADY_PENDING',
          'You already claimed this business. We are checking it.',
        );
      if (open.length >= MAX_OPEN_CLAIMS)
        throw new Problem(
          409,
          'TOO_MANY',
          'Wait until we have checked your other claims',
        );
      const claim = await db.businessClaim.create({
        data: {
          organizationId,
          claimantId: user.id,
          proofCiphertext: encryptField(
            JSON.stringify(proof),
            this.config.FIELD_ENCRYPTION_KEY,
          ),
        },
        include: claimInclude,
      });
      await db.organization.update({
        where: { entityId: organizationId },
        data: { claimState: 'CLAIM_PENDING' },
      });
      return claimView(claim);
    });
  }

  async claims(user: UserContext) {
    const rows = await this.prisma.businessClaim.findMany({
      where: { claimantId: user.id },
      include: claimInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
    return { items: rows.map(claimView) };
  }

  async withdrawClaim(user: UserContext, id: string) {
    return this.prisma.$transaction(async (db) => {
      const found = await db.businessClaim.findFirst({
        where: { id, claimantId: user.id },
      });
      if (!found) throw notFound();
      const { organizationId } = found;
      await lockBusiness(db, organizationId);
      const { count } = await db.businessClaim.updateMany({
        where: { id, status: OPEN_CLAIM },
        data: { status: 'WITHDRAWN', decidedAt: new Date() },
      });
      if (!count)
        throw new Problem(409, 'WRONG_STATE', 'This claim is already decided');
      await settleClaimState(db, organizationId);
      return claimView(
        await db.businessClaim.findUniqueOrThrow({
          where: { id },
          include: claimInclude,
        }),
      );
    });
  }

  // ---------- Representatives ----------

  async members(user: UserContext, id: string) {
    await requireRole(this.prisma, user, id, ANYONE);
    const [members, invites] = await Promise.all([
      this.prisma.organizationMember.findMany({
        where: { organizationId: id, status: 'ACTIVE' },
        include: { user: { include: requesterInclude } },
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.organizationInvite.findMany({
        where: { organizationId: id, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    return {
      items: [
        ...members.map((m) => ({
          id: m.id,
          displayName:
            requesterRef(m.user).displayName ||
            (m.user.phoneCiphertext
              ? maskPhone(this.reveal(m.user.phoneCiphertext))
              : ''),
          role: m.role,
          status: m.status,
          isMe: m.userId === user.id,
        })),
        ...invites.map(inviteAsMember),
      ],
    };
  }

  /**
   * The answer is the same for a number with an account and without one, so this
   * cannot be used to look people up.
   */
  async invite(
    user: UserContext,
    id: string,
    { phone, role }: z.infer<typeof inviteInput>,
  ) {
    requireAdult(user);
    const phoneHash = channelHash(phone, this.config.CHANNEL_HASH_KEY);
    return this.prisma.$transaction(async (db) => {
      await lockBusiness(db, id);
      await requireRole(db, user, id, OWNERS);
      const team = { organizationId: id };
      if (
        await db.organizationMember.count({
          where: { ...team, status: 'ACTIVE', user: { phoneHash } },
        })
      )
        throw badField('phone', 'This person is already in the team');
      const [members, invites] = await Promise.all([
        db.organizationMember.count({ where: team }),
        db.organizationInvite.count({
          where: { ...team, phoneHash: { not: phoneHash } },
        }),
      ]);
      if (members + invites >= MAX_TEAM)
        throw new Problem(409, 'TOO_MANY', 'The team is full');
      const data = { role, expiresAt: new Date(Date.now() + INVITE_MS) };
      const key = { organizationId_phoneHash: { ...team, phoneHash } };
      const isNew = !(await db.organizationInvite.count({
        where: { ...team, phoneHash },
      }));
      const invite = await db.organizationInvite.upsert({
        where: key,
        create: { ...team, phoneHash, phoneMasked: maskPhone(phone), ...data },
        update: data,
      });
      const account = await db.user.findUnique({ where: { phoneHash } });
      if (isNew && account?.status === 'ACTIVE')
        await notify(db, account.id, 'business_invite', '/account/businesses');
      await auditOwner(db, user, 'business.member_invited', id, { role });
      return inviteAsMember(invite);
    });
  }

  /** Also takes back an invitation. Anyone may leave; only an owner removes others. */
  async remove(user: UserContext, id: string, memberId: string) {
    await this.prisma.$transaction(async (db) => {
      await lockBusiness(db, id);
      const role = await requireRole(db, user, id, ANYONE);
      const member = await db.organizationMember.findFirst({
        where: { id: memberId, organizationId: id },
      });
      if (member?.userId !== user.id && role !== 'OWNER')
        await requireRole(db, user, id, OWNERS);
      if (!member) {
        const { count } = await db.organizationInvite.deleteMany({
          where: { id: memberId, organizationId: id },
        });
        if (!count) throw notFound();
        return;
      }
      if (member.role === 'OWNER') {
        const others = await db.organizationMember.count({
          where: {
            organizationId: id,
            role: 'OWNER',
            status: 'ACTIVE',
            id: { not: memberId },
          },
        });
        if (!others)
          throw new Problem(
            409,
            'LAST_OWNER',
            'A business needs an owner. Add another owner first.',
          );
      }
      await db.organizationMember.delete({ where: { id: memberId } });
      await auditOwner(db, user, 'business.member_removed', id, {
        userId: member.userId,
      });
    });
  }

  // ---------- Invitations to me ----------

  async invites(user: UserContext) {
    const rows = await this.prisma.organizationInvite.findMany({
      where: await this.toMe(this.prisma, user),
      include: { organization: { include: { entity: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return {
      items: rows.map((i) => ({
        id: i.id,
        organizationId: i.organizationId,
        businessName: i.organization.entity.displayName,
        role: i.role,
        expiresAt: i.expiresAt.toISOString(),
      })),
    };
  }

  async accept(user: UserContext, inviteId: string) {
    requireAdult(user);
    await this.prisma.$transaction(async (db) => {
      const { organizationId } = await this.myInvite(db, user, inviteId);
      await lockBusiness(db, organizationId);
      // Read again after the lock: an owner may have taken it back.
      const { role } = await this.myInvite(db, user, inviteId);
      const member = { role, status: 'ACTIVE' } as const;
      const key = { organizationId, userId: user.id };
      await db.organizationMember.upsert({
        where: { organizationId_userId: key },
        create: { ...key, ...member },
        update: member,
      });
      await db.organizationInvite.delete({ where: { id: inviteId } });
      await auditOwner(db, user, 'business.member_joined', organizationId, {
        role,
      });
    });
  }

  async decline(user: UserContext, inviteId: string) {
    await this.prisma.$transaction(async (db) => {
      const { id } = await this.myInvite(db, user, inviteId);
      await db.organizationInvite.delete({ where: { id } });
    });
  }

  private async myInvite(db: Db, user: UserContext, id: string) {
    const invite = await db.organizationInvite.findFirst({
      where: { ...(await this.toMe(db, user)), id },
    });
    if (!invite) throw notFound();
    return invite;
  }

  private async toMe(db: Db, user: UserContext) {
    const { phoneHash } = await db.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    return {
      phoneHash: phoneHash ?? '',
      expiresAt: { gt: new Date() },
      organization: { entity: { status: { not: 'REMOVED' } } },
    } satisfies Prisma.OrganizationInviteWhereInput;
  }

  private reveal = (data: Uint8Array) =>
    decryptField(data, this.config.FIELD_ENCRYPTION_KEY);
}

const inviteAsMember = (i: Prisma.OrganizationInviteGetPayload<object>) => ({
  id: i.id,
  displayName: i.phoneMasked,
  role: i.role,
  status: 'INVITED' as const,
  isMe: false,
});

const claimView = (
  c: Prisma.BusinessClaimGetPayload<{ include: typeof claimInclude }>,
) =>
  compact({
    id: c.id,
    organizationId: c.organizationId,
    businessName: c.organization.entity.displayName,
    status: c.status,
    decisionNote: c.decisionNote,
    createdAt: c.createdAt.toISOString(),
  });
