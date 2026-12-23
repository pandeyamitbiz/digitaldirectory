import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import {
  ConsentService,
  endConsents,
  grant,
} from '../account/consent.service.js';
import { DAY_MS, enquiryQuota } from '../account/limits.js';
import {
  requireActive,
  requireAdult,
  type UserContext,
} from '../account/user-context.js';
import { type Paging, pageOf } from '../admin/paging.js';
import { decryptField } from '../admin/secrets.js';
import { CursorService } from '../common/cursor.js';
import type { Locale } from '../common/locale.js';
import { badField, notFound, Problem, tryAfter } from '../common/problem.js';
import { CONFIG, type AppEnv } from '../config.js';
import {
  ConversationReader,
  noBlockWith,
} from '../contact/conversation-access.js';
import { notifyBusiness } from '../contact/notification.service.js';
import { lockPair } from '../contact/relations.js';
import { requestInclude, requestView } from '../contact/request-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { RequestPurpose } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  answersCustomers,
  ANYONE,
  enquiriesPath,
  ENQUIRY_PURPOSES,
  requireRole,
} from './access.js';

/** A business that does not answer in this time loses the enquiry. */
const OPEN_FOR_MS = 14 * DAY_MS;
/** After a business closed a conversation. */
const COOLDOWN_MS = 30 * DAY_MS;

export const phoneInput = z.strictObject({ policyVersion: z.string().max(50) });

/** What customers write to a business, and what the business sees of them. */
@Injectable()
export class EnquiryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
    private readonly consents: ConsentService,
    private readonly conversations: ConversationReader,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  async send(
    user: UserContext,
    idempotencyKey: string,
    input: {
      targetEntityId: string;
      purpose: RequestPurpose;
      message?: string;
    },
  ) {
    const { targetEntityId, message } = input;
    if (!message) throw badField('message', 'Write what you need');
    const purpose = ENQUIRY_PURPOSES.find((p) => p === input.purpose);
    if (!purpose) throw badField('purpose', 'Not for a business');
    const id = await this.prisma.$transaction(async (db) => {
      await lockPair(db, user.id, user.id);
      const sent = await db.contactRequest.findUnique({
        where: {
          requesterId_idempotencyKey: { requesterId: user.id, idempotencyKey },
        },
      });
      if (sent) return sent.id;
      const business = await db.directoryEntity.findFirst({
        where: { AND: [answersCustomers, { id: targetEntityId }] },
      });
      if (!business)
        throw new Problem(
          403,
          'NOT_ACCEPTING_REQUESTS',
          'This business does not take messages here',
        );
      if (
        await db.organizationMember.count({
          where: {
            organizationId: targetEntityId,
            userId: user.id,
            status: 'ACTIVE',
          },
        })
      )
        throw badField('targetEntityId', 'This is your own business');

      const now = new Date();
      const mine = { requesterId: user.id, targetEntityId };
      await db.contactRequest.updateMany({
        where: { ...mine, status: 'PENDING', expiresAt: { lte: now } },
        data: { status: 'EXPIRED' },
      });
      const last = await db.contactRequest.findFirst({
        where: mine,
        orderBy: { createdAt: 'desc' },
      });
      if (last?.status === 'PENDING' || last?.status === 'ACCEPTED')
        throw new Problem(
          409,
          'ALREADY_PENDING',
          'You already have an open conversation with this business',
        );
      const again = new Date((last?.respondedAt?.getTime() ?? 0) + COOLDOWN_MS);
      if (last?.status === 'REJECTED' && again > now)
        throw tryAfter(
          'COOLDOWN_ACTIVE',
          'This business closed your last conversation. Wait before writing again.',
          again,
        );
      const quota = await enquiryQuota(db, user);
      if (!quota.left)
        throw tryAfter(
          'REQUEST_QUOTA_REACHED',
          'You have written to enough businesses for today',
          quota.nextAt,
        );
      const request = await db.contactRequest.create({
        data: {
          ...mine,
          purpose,
          message,
          idempotencyKey,
          expiresAt: new Date(now.getTime() + OPEN_FOR_MS),
          conversation: {
            create: {
              conversationParticipants: { create: { userId: user.id } },
              messages: { create: { senderId: user.id, body: message } },
            },
          },
        },
      });
      await notifyBusiness(
        db,
        targetEntityId,
        ANYONE,
        'enquiry_received',
        enquiriesPath(targetEntityId),
      );
      return request.id;
    });
    return requestView(
      await this.prisma.contactRequest.findUniqueOrThrow({
        where: { id },
        include: requestInclude,
      }),
    );
  }

  /** Last written first. A customer who blocked this person, or is blocked, is left out. */
  async list(user: UserContext, organizationId: string, paging: Paging) {
    await requireRole(this.prisma, user, organizationId, ANYONE);
    return pageOf(
      this.cursors,
      { enquiries: organizationId },
      paging,
      async (window) => {
        const rows = await this.prisma.contactRequest.findMany({
          where: this.seen(user, organizationId),
          include: requestInclude,
          orderBy: [{ conversation: { updatedAt: 'desc' } }, { id: 'desc' }],
          ...window,
        });
        const unread = await this.conversations.unread(
          user,
          rows.flatMap((r) => r.conversation?.id ?? []),
        );
        return rows.map((r) => ({
          ...requestView(r),
          unreadCount: unread.get(r.conversation?.id ?? '') ?? 0,
        }));
      },
      (row) => row,
    );
  }

  async get(user: UserContext, organizationId: string, id: string) {
    await requireRole(this.prisma, user, organizationId, ANYONE);
    return requestView(await this.load(this.prisma, user, organizationId, id));
  }

  /** Ends the conversation. The customer waits 30 days before writing again. */
  async close(user: UserContext, organizationId: string, id: string) {
    requireActive(user);
    await requireRole(this.prisma, user, organizationId, ANYONE);
    await this.load(this.prisma, user, organizationId, id);
    const { count } = await this.prisma.contactRequest.updateMany({
      where: { id, status: { in: ['PENDING', 'ACCEPTED'] } },
      data: { status: 'REJECTED', respondedAt: new Date() },
    });
    if (!count)
      throw new Problem(
        409,
        'REQUEST_CLOSED',
        'This conversation is already closed',
      );
    return this.get(user, organizationId, id);
  }

  // ---------- The customer's number ----------

  /** The customer shows the number they sign in with to this business, until they stop. */
  async sharePhone(
    user: UserContext,
    id: string,
    { policyVersion }: z.infer<typeof phoneInput>,
    locale: Locale,
  ) {
    requireAdult(user);
    return this.prisma.$transaction(async (db) => {
      const row = await this.own(db, user, id);
      if (row.phoneConsent?.status === 'GRANTED') return requestView(row);
      if (
        !['PENDING', 'ACCEPTED'].includes(row.status) ||
        (row.status === 'PENDING' && row.expiresAt <= new Date())
      )
        throw new Problem(409, 'REQUEST_CLOSED', 'This conversation is closed');
      const policyId = await this.consents.noticeId(db, policyVersion, locale);
      const phoneConsentId = await grant(
        db,
        user.id,
        'CONTACT_SHARING',
        { requestId: id, organizationId: row.targetEntityId, kind: 'PHONE' },
        policyId,
      );
      return requestView(
        await db.contactRequest.update({
          where: { id },
          data: { phoneConsentId },
          include: requestInclude,
        }),
      );
    });
  }

  async hidePhone(user: UserContext, id: string) {
    await this.prisma.$transaction(async (db) => {
      const { phoneConsentId } = await this.own(db, user, id);
      if (phoneConsentId) await endConsents(db, [phoneConsentId]);
    });
  }

  /** Checked at the moment of the tap, and written down before the number is shown. */
  async revealPhone(user: UserContext, organizationId: string, id: string) {
    requireActive(user);
    await requireRole(this.prisma, user, organizationId, ANYONE);
    return this.prisma.$transaction(async (db) => {
      const row = await this.load(db, user, organizationId, id);
      const customer = await db.user.findUniqueOrThrow({
        where: { id: row.requesterId },
      });
      if (
        row.phoneConsent?.status !== 'GRANTED' ||
        !['PENDING', 'ACCEPTED'].includes(row.status) ||
        customer.status !== 'ACTIVE' ||
        !customer.phoneCiphertext
      )
        throw notFound();
      await db.auditLog.create({
        data: {
          actorType: 'USER',
          actorId: user.id,
          requestId: user.requestId,
          action: 'contact.revealed',
          objectType: 'contact_request',
          objectId: id,
          metadata: { organizationId },
        },
      });
      return {
        kind: 'PHONE' as const,
        value: decryptField(
          customer.phoneCiphertext,
          this.config.FIELD_ENCRYPTION_KEY,
        ),
        purpose: row.purpose,
      };
    });
  }

  private async own(
    db: Prisma.TransactionClient,
    user: UserContext,
    id: string,
  ) {
    await lockPair(db, user.id, user.id);
    const row = await db.contactRequest.findFirst({
      where: { id, requesterId: user.id, recipientUserId: null },
      include: requestInclude,
    });
    if (!row) throw notFound();
    return row;
  }

  private async load(
    db: Prisma.TransactionClient,
    user: UserContext,
    organizationId: string,
    id: string,
  ) {
    const row = await db.contactRequest.findFirst({
      where: { AND: [this.seen(user, organizationId), { id }] },
      include: requestInclude,
    });
    if (!row) throw notFound();
    return row;
  }

  private seen = (user: UserContext, organizationId: string) =>
    ({
      targetEntityId: organizationId,
      recipientUserId: null,
      requester: noBlockWith(user.id),
    }) satisfies Prisma.ContactRequestWhereInput;
}
