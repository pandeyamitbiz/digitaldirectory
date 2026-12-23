import { Inject, Injectable } from '@nestjs/common';
import { endConsents } from '../account/consent.service.js';
import { requireActive, type UserContext } from '../account/user-context.js';
import { type Paging, pageOf } from '../admin/paging.js';
import { decryptField } from '../admin/secrets.js';
import { answersCustomers, ANYONE, enquiriesPath } from '../business/access.js';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { hasLink } from '../common/text.js';
import { CONFIG, type AppEnv } from '../config.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { maskValue } from '../people/profile.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConversationReader, mayRead } from './conversation-access.js';
import { notifyBusiness, notifyOnce } from './notification.service.js';
import { disconnect, lockPair, personRef, requesterRef } from './relations.js';
import { isEnquiry, requestInclude } from './request-view.js';

const connectionInclude = {
  contactPermissions: { include: { channel: true } },
  contactRequest: { include: requestInclude },
} satisfies Prisma.ConnectionInclude;
type ConnectionRow = Prisma.ConnectionGetPayload<{
  include: typeof connectionInclude;
}>;

type RequestRow = Prisma.ContactRequestGetPayload<{
  include: typeof requestInclude;
}>;

const messageInclude = {
  contactRequest: { include: requestInclude },
  conversationParticipants: { include: { user: true } },
  messages: { orderBy: { createdAt: 'desc' }, take: 1 },
} satisfies Prisma.ConversationInclude;
type ConversationRow = Prisma.ConversationGetPayload<{
  include: typeof messageInclude;
}>;

const WORKING = {
  status: { in: ['ACTIVE', 'RESTRICTED'] },
} satisfies Prisma.UserWhereInput;

/** People who accepted each other, what they share, and what they write. */
@Injectable()
export class ConnectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
    private readonly reader: ConversationReader,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  list(user: UserContext, paging: Paging) {
    return pageOf(
      this.cursors,
      { contacts: user.id },
      paging,
      (window) =>
        this.prisma.connection.findMany({
          where: this.mine(user),
          include: connectionInclude,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          ...window,
        }),
      (row) => this.view(user, row),
    );
  }

  async get(user: UserContext, id: string) {
    const row = await this.prisma.connection.findFirst({
      where: { AND: [this.mine(user), { id }] },
      include: connectionInclude,
    });
    if (!row) throw notFound();
    return this.view(user, row);
  }

  /** Checked at the moment of the tap, and written down before the value is shown. */
  async reveal(user: UserContext, permissionId: string) {
    return this.prisma.$transaction(async (db) => {
      const permission = await db.contactPermission.findFirst({
        where: {
          id: permissionId,
          granteeId: user.id,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          grantor: { status: 'ACTIVE' },
          connection: { revokedAt: null },
        },
        include: { channel: true },
      });
      if (!permission) throw notFound();
      await db.auditLog.create({
        data: {
          actorType: 'USER',
          actorId: user.id,
          action: 'contact.revealed',
          objectType: 'contact_permission',
          objectId: permission.id,
          requestId: user.requestId,
        },
      });
      return compact({
        kind: permission.channel.kind,
        value: decryptField(
          permission.channel.valueCiphertext!,
          this.config.FIELD_ENCRYPTION_KEY,
        ),
        purpose: permission.purpose,
        expiresAt: permission.expiresAt?.toISOString(),
      });
    });
  }

  async remove(user: UserContext, id: string) {
    await this.prisma.$transaction(async (db) => {
      const row = await db.connection.findFirst({
        where: { AND: [this.mine(user), { id }] },
      });
      if (!row) throw notFound();
      const other = otherId(user, row);
      await lockPair(db, user.id, other);
      await disconnect(db, user.id, other);
    });
  }

  async stopSharing(user: UserContext, permissionId: string) {
    await this.prisma.$transaction(async (db) => {
      const permission = await db.contactPermission.findFirst({
        where: { id: permissionId, grantorId: user.id, revokedAt: null },
      });
      if (!permission) throw notFound();
      await endConsents(db, [permission.consentRecordId]);
    });
  }

  // ---------- Messages ----------

  /** Enquiries to a business are listed with that business, not here. */
  conversations(user: UserContext, paging: Paging) {
    return pageOf(
      this.cursors,
      { conversations: user.id },
      paging,
      async (window) => {
        const rows = await this.prisma.conversation.findMany({
          where: {
            OR: [
              { contactRequest: { requesterId: user.id } },
              { contactRequest: { recipientUserId: user.id } },
            ],
          },
          include: messageInclude,
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          ...window,
        });
        const unread = await this.reader.unread(
          user,
          rows.map((r) => r.id),
        );
        return Promise.all(
          rows.map(async (row) => ({
            row,
            unread: unread.get(row.id) ?? 0,
            isClosed: await this.isClosed(this.prisma, row),
          })),
        );
      },
      ({ row, unread, isClosed }) =>
        compact({
          id: row.id,
          with: counterpart(user, row.contactRequest),
          purpose: row.contactRequest.purpose,
          lastMessageAt: row.messages[0]?.createdAt.toISOString(),
          unreadCount: unread,
          isClosed,
        }),
    );
  }

  /** Newest first. Opening the first page marks the conversation as read. */
  async messages(user: UserContext, id: string, paging: Paging) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { AND: [mayRead(user.id), { id }] },
      include: { contactRequest: true },
    });
    if (!conversation) throw notFound();
    const { contactRequest: request } = conversation;
    // People of one business speak with one voice.
    const isMine =
      isEnquiry(request) && request.requesterId !== user.id
        ? (senderId: string) => senderId !== request.requesterId
        : (senderId: string) => senderId === user.id;
    if (!paging.cursor) {
      const key = { conversationId: id, userId: user.id };
      const lastReadAt = new Date();
      await this.prisma.conversationParticipant.upsert({
        where: { conversationId_userId: key },
        create: { ...key, lastReadAt },
        update: { lastReadAt },
      });
    }
    return pageOf(
      this.cursors,
      { messages: id },
      paging,
      (window) =>
        this.prisma.message.findMany({
          where: { conversationId: id },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          ...window,
        }),
      (m) => messageView(m, isMine(m.senderId)),
    );
  }

  async send(user: UserContext, id: string, body: string) {
    requireActive(user);
    // Links wait until they can be checked against a list of harmful ones. (E15-06)
    if (hasLink(body))
      throw new Problem(400, 'LINK_IN_TEXT', 'Web addresses cannot be sent', [
        { path: 'body', message: 'Holds a web address' },
      ]);
    return this.prisma.$transaction(async (db) => {
      const access = { AND: [mayRead(user.id), { id }] };
      const found = await db.conversation.findFirst({
        where: access,
        include: { contactRequest: true },
      });
      if (!found) throw notFound();
      const { requesterId, recipientUserId, targetEntityId } =
        found.contactRequest;
      const isCustomer = requesterId === user.id;
      await lockPair(db, requesterId, recipientUserId ?? user.id);
      const conversation = await db.conversation.findFirst({
        where: access,
        include: messageInclude,
      });
      if (!conversation) throw notFound();
      if (await this.isClosed(db, conversation))
        throw new Problem(
          409,
          'CONVERSATION_CLOSED',
          'This conversation is closed',
        );
      const request = conversation.contactRequest;
      if (isEnquiry(request) && request.status === 'PENDING') {
        if (isCustomer)
          throw new Problem(
            409,
            'WAIT_FOR_REPLY',
            'Wait until the business answers',
          );
        await db.contactRequest.updateMany({
          where: { id: request.id, status: 'PENDING' },
          data: { status: 'ACCEPTED', respondedAt: new Date() },
        });
      }
      const message = await db.message.create({
        data: { conversationId: id, senderId: user.id, body },
      });
      await db.conversation.update({
        where: { id },
        data: { updatedAt: message.createdAt },
      });
      const link = `/inbox/messages/${id}`;
      if (!isEnquiry(request))
        await notifyOnce(
          db,
          isCustomer ? recipientUserId! : requesterId,
          'message_received',
          link,
        );
      else if (isCustomer)
        await notifyBusiness(
          db,
          targetEntityId,
          ANYONE,
          'enquiry_received',
          enquiriesPath(targetEntityId),
        );
      else await notifyOnce(db, requesterId, 'message_received', link);
      return messageView(message, true);
    });
  }

  private async isClosed(db: Prisma.TransactionClient, c: ConversationRow) {
    const r = c.contactRequest;
    if (!isEnquiry(r))
      return (
        c.closedAt !== null ||
        c.conversationParticipants.some((p) => p.user.status !== 'ACTIVE')
      );
    const isOpen =
      r.status === 'ACCEPTED' ||
      (r.status === 'PENDING' && r.expiresAt > new Date());
    if (!isOpen || r.requester.status !== 'ACTIVE') return true;
    return !(await db.directoryEntity.count({
      where: { AND: [answersCustomers, { id: r.targetEntityId }] },
    }));
  }

  private mine(user: UserContext): Prisma.ConnectionWhereInput {
    return {
      revokedAt: null,
      contactRequestId: { not: null },
      OR: [
        { userLowId: user.id, userHigh: WORKING },
        { userHighId: user.id, userLow: WORKING },
      ],
    };
  }

  private view(user: UserContext, row: ConnectionRow) {
    const now = new Date();
    const shared = (mine: boolean) =>
      row.contactPermissions
        .filter(
          (p) =>
            (p.grantorId === user.id) === mine &&
            !p.revokedAt &&
            (!p.expiresAt || p.expiresAt > now),
        )
        .map((p) =>
          compact({
            permissionId: p.id,
            kind: p.channel.kind,
            label: p.channel.label,
            maskedValue: maskValue(
              decryptField(
                p.channel.valueCiphertext!,
                this.config.FIELD_ENCRYPTION_KEY,
              ),
            ),
            expiresAt: p.expiresAt?.toISOString(),
          }),
        );
    return compact({
      id: row.id,
      person: counterpart(user, row.contactRequest!),
      since: row.createdAt.toISOString(),
      receivedPermissions: shared(false),
      grantedPermissions: shared(true),
      conversationId: row.contactRequest!.conversation?.id,
    });
  }
}

/** The other person, under the name they used in this request. */
const counterpart = (user: UserContext, request: RequestRow) =>
  request.requesterId === user.id
    ? personRef(request.targetEntity)
    : requesterRef(request.requester);

const otherId = (
  user: UserContext,
  c: { userLowId: string; userHighId: string },
) => (c.userLowId === user.id ? c.userHighId : c.userLowId);

const messageView = (
  m: Prisma.MessageGetPayload<object>,
  senderIsMe: boolean,
) => ({
  id: m.id,
  senderIsMe,
  body: m.removedAt ? '' : m.body,
  createdAt: m.createdAt.toISOString(),
  removed: m.removedAt !== null,
});
