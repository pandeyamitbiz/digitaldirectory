import { Inject, Injectable } from '@nestjs/common';
import { endConsents } from '../account/consent.service.js';
import { requireActive, type UserContext } from '../account/user-context.js';
import { type Paging, pageOf } from '../admin/paging.js';
import { decryptField } from '../admin/secrets.js';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { hasLink } from '../common/text.js';
import { CONFIG, type AppEnv } from '../config.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { maskValue } from '../people/profile.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { notify } from './notification.service.js';
import {
  disconnect,
  lockPair,
  personInclude,
  personRef,
  requesterInclude,
  requesterRef,
} from './relations.js';

const requestInclude = {
  requester: { include: requesterInclude },
  targetEntity: { include: personInclude },
} satisfies Prisma.ContactRequestInclude;
type RequestRow = Prisma.ContactRequestGetPayload<{
  include: typeof requestInclude;
}>;

const connectionInclude = {
  contactPermissions: { include: { channel: true } },
  contactRequest: {
    include: { ...requestInclude, conversation: true },
  },
} satisfies Prisma.ConnectionInclude;
type ConnectionRow = Prisma.ConnectionGetPayload<{
  include: typeof connectionInclude;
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

  conversations(user: UserContext, paging: Paging) {
    return pageOf(
      this.cursors,
      { conversations: user.id },
      paging,
      async (window) => {
        const rows = await this.prisma.conversation.findMany({
          where: { conversationParticipants: { some: { userId: user.id } } },
          include: messageInclude,
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          ...window,
        });
        const unread = await this.unread(
          user,
          rows.map((r) => r.id),
        );
        return rows.map((row) => ({ row, unread: unread.get(row.id) ?? 0 }));
      },
      ({ row, unread }) =>
        compact({
          id: row.id,
          with: counterpart(user, row.contactRequest),
          purpose: row.contactRequest.purpose,
          lastMessageAt: row.messages[0]?.createdAt.toISOString(),
          unreadCount: unread,
          isClosed: isClosed(row),
        }),
    );
  }

  /** Newest first. Opening the first page marks the conversation as read. */
  async messages(user: UserContext, id: string, paging: Paging) {
    const { count } = await this.prisma.conversationParticipant.updateMany({
      where: { conversationId: id, userId: user.id },
      data: paging.cursor ? {} : { lastReadAt: new Date() },
    });
    if (!count) throw notFound();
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
      (m) => messageView(user, m),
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
      const found = await db.conversationParticipant.findFirst({
        where: { conversationId: id, userId: { not: user.id } },
      });
      if (!found) throw notFound();
      await lockPair(db, user.id, found.userId);
      const conversation = await db.conversation.findFirst({
        where: {
          id,
          conversationParticipants: { some: { userId: user.id } },
        },
        include: messageInclude,
      });
      if (!conversation) throw notFound();
      if (isClosed(conversation))
        throw new Problem(
          409,
          'CONVERSATION_CLOSED',
          'This conversation is closed',
        );
      const message = await db.message.create({
        data: { conversationId: id, senderId: user.id, body },
      });
      await db.conversation.update({
        where: { id },
        data: { updatedAt: message.createdAt },
      });
      // One notice until the person looks, not one for each message.
      const link = `/inbox/messages/${id}`;
      const waiting = await db.notification.count({
        where: {
          userId: found.userId,
          templateKey: 'message_received',
          readAt: null,
          data: { path: ['link'], equals: link },
        },
      });
      if (!waiting) await notify(db, found.userId, 'message_received', link);
      return messageView(user, message);
    });
  }

  private async unread(user: UserContext, ids: string[]) {
    if (!ids.length) return new Map<string, number>();
    const rows = await this.prisma.$queryRaw<{ id: string; n: number }[]>`
      SELECT m.conversation_id AS id, count(*)::int AS n
      FROM messages m
      JOIN conversation_participants p ON p.conversation_id = m.conversation_id AND p.user_id = ${user.id}::uuid
      WHERE m.conversation_id = ANY(${ids}::uuid[]) AND m.sender_id <> ${user.id}::uuid
        AND m.removed_at IS NULL AND (p.last_read_at IS NULL OR m.created_at > p.last_read_at)
      GROUP BY m.conversation_id`;
    return new Map(rows.map((r) => [r.id, r.n]));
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

const isClosed = (c: ConversationRow) =>
  c.closedAt !== null ||
  c.conversationParticipants.some((p) => p.user.status !== 'ACTIVE');

const messageView = (
  user: UserContext,
  m: Prisma.MessageGetPayload<object>,
) => ({
  id: m.id,
  senderIsMe: m.senderId === user.id,
  body: m.removedAt ? '' : m.body,
  createdAt: m.createdAt.toISOString(),
  removed: m.removedAt !== null,
});
