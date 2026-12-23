import { Injectable } from '@nestjs/common';
import type { UserContext } from '../account/user-context.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const noBlockWith = (userId: string) =>
  ({
    blockedUsersAsBlocker: { none: { blockedId: userId } },
    blockedUsersAsBlocked: { none: { blockerId: userId } },
  }) satisfies Prisma.UserWhereInput;

/**
 * Conversations this person may read. Two people read theirs as participants. The
 * people of a business read its enquiries for as long as they work there.
 */
export const mayRead = (userId: string) =>
  ({
    OR: [
      {
        contactRequest: { recipientUserId: { not: null } },
        conversationParticipants: { some: { userId } },
      },
      { contactRequest: { recipientUserId: null, requesterId: userId } },
      {
        contactRequest: {
          recipientUserId: null,
          requester: noBlockWith(userId),
          targetEntity: {
            organization: {
              organizationMembers: { some: { userId, status: 'ACTIVE' } },
            },
          },
        },
      },
    ],
  }) satisfies Prisma.ConversationWhereInput;

@Injectable()
export class ConversationReader {
  constructor(private readonly prisma: PrismaService) {}

  /** For a business, only what the customer wrote counts as unread. */
  async unread(user: UserContext, ids: string[]) {
    if (!ids.length) return new Map<string, number>();
    const rows = await this.prisma.$queryRaw<{ id: string; n: number }[]>`
      SELECT m.conversation_id AS id, count(*)::int AS n
      FROM messages m
      JOIN conversations c ON c.id = m.conversation_id
      JOIN contact_requests r ON r.id = c.contact_request_id
      LEFT JOIN conversation_participants p ON p.conversation_id = c.id AND p.user_id = ${user.id}::uuid
      WHERE m.conversation_id = ANY(${ids}::uuid[]) AND m.sender_id <> ${user.id}::uuid
        AND (r.recipient_user_id IS NOT NULL OR r.requester_id = ${user.id}::uuid OR m.sender_id = r.requester_id)
        AND m.removed_at IS NULL AND (p.last_read_at IS NULL OR m.created_at > p.last_read_at)
      GROUP BY m.conversation_id`;
    return new Map(rows.map((r) => [r.id, r.n]));
  }
}
