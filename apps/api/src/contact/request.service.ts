import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { ConsentService, grant } from '../account/consent.service.js';
import { DAY_MS, requestQuota } from '../account/limits.js';
import {
  requireActive,
  requireAdult,
  type UserContext,
} from '../account/user-context.js';
import { type Paging, pageOf } from '../admin/paging.js';
import { CursorService } from '../common/cursor.js';
import type { Locale } from '../common/locale.js';
import { badField, notFound, Problem, tryAfter } from '../common/problem.js';
import { uuid } from '../common/validation.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { ReportReason, RequestStatus } from '../generated/prisma/enums.js';
import { pair, PeopleViewService } from '../people/people.service.js';
import {
  OPEN_PURPOSES,
  refuseContactDetails,
} from '../people/profile-input.js';
import { profileRequired } from '../people/profile.service.js';
import { listedPerson } from '../people/visible.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConnectionService } from './connection.service.js';
import { notify } from './notification.service.js';
import {
  isBlocked,
  lockPair,
  personInclude,
  personRef,
  requesterInclude,
  requesterRef,
} from './relations.js';
import { blockUser, report } from './safety.service.js';

type Db = Prisma.TransactionClient;

const OPEN_FOR_MS = 14 * DAY_MS;
/** After a no, silence, a withdrawal or an ended connection. Always after a block. */
const COOLDOWN_MS = 30 * DAY_MS;
const SAME_TEXT_PEOPLE = 3;

export const requestInput = z.object({
  targetEntityId: uuid,
  purpose: z.enum([...OPEN_PURPOSES, 'COMMERCIAL_OFFER']),
  message: z.string().trim().max(300).optional(),
});
export const acceptInput = z.object({
  shareChannelIds: z.array(uuid).max(5),
  allowMessaging: z.boolean(),
  expiresAt: z.iso.datetime({ offset: true }).optional(),
  policyVersion: z.string().max(50),
});
export const rejectInput = z.object({
  blockRequester: z.boolean().default(false),
  reportReason: z.enum(ReportReason).optional(),
});
export const statusFilter = z.enum(RequestStatus);

const include = {
  requester: { include: requesterInclude },
  targetEntity: { include: personInclude },
} satisfies Prisma.ContactRequestInclude;
type Row = Prisma.ContactRequestGetPayload<{ include: typeof include }>;

/**
 * One answer for someone who is hidden, blocked, gone or not taking requests, so
 * a sender cannot learn which it is.
 */
const notAccepting = () =>
  new Problem(
    403,
    'NOT_ACCEPTING_REQUESTS',
    'This person is not accepting requests',
  );

@Injectable()
export class RequestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
    private readonly people: PeopleViewService,
    private readonly consents: ConsentService,
    private readonly connections: ConnectionService,
  ) {}

  async send(
    user: UserContext,
    idempotencyKey: string,
    input: z.infer<typeof requestInput>,
  ) {
    requireAdult(user);
    refuseContactDetails({ message: input.message });
    const id = await this.prisma.$transaction(async (db) => {
      const target = await db.directoryEntity.findFirst({
        where: {
          AND: [
            listedPerson(user.id),
            { id: input.targetEntityId, profile: { acceptsRequests: true } },
          ],
        },
        include: { profile: true },
      });
      const recipientId = target?.profile?.userId;
      await lockPair(db, user.id, recipientId ?? user.id);
      const sent = await db.contactRequest.findUnique({
        where: {
          requesterId_idempotencyKey: { requesterId: user.id, idempotencyKey },
        },
      });
      if (sent) return sent.id;
      if (!(await db.profile.count({ where: { userId: user.id } })))
        throw profileRequired();

      const accepted =
        target && recipientId && recipientId !== user.id
          ? await this.people.acceptedPurposes(target, db)
          : [];
      // Read again after the lock: a block may have come in between.
      if (
        !recipientId ||
        !accepted.includes(input.purpose) ||
        (await isBlocked(db, user.id, recipientId))
      )
        throw notAccepting();

      await this.checkHistory(db, user.id, recipientId);
      const quota = await requestQuota(db, user);
      if (!quota.left)
        throw tryAfter(
          'REQUEST_QUOTA_REACHED',
          'You have used all your requests for today',
          quota.nextAt,
        );
      const request = await db.contactRequest.create({
        data: {
          requesterId: user.id,
          recipientUserId: recipientId,
          targetEntityId: input.targetEntityId,
          purpose: input.purpose,
          message: input.message || null,
          idempotencyKey,
          expiresAt: new Date(Date.now() + OPEN_FOR_MS),
        },
      });
      await this.watchForSpam(db, user.id, request.message);
      await notify(
        db,
        recipientId,
        'request_received',
        `/inbox/requests/${request.id}`,
      );
      return request.id;
    });
    return this.get(user, id);
  }

  incoming(
    user: UserContext,
    status: RequestStatus | undefined,
    paging: Paging,
  ) {
    return this.page(
      { recipientUserId: user.id, ...withStatus(status) },
      paging,
      user,
    );
  }

  outgoing(user: UserContext, paging: Paging) {
    return this.page({ requesterId: user.id }, paging, user);
  }

  async get(user: UserContext, id: string) {
    const row = await this.prisma.contactRequest.findFirst({
      where: {
        id,
        OR: [{ requesterId: user.id }, { recipientUserId: user.id }],
      },
      include,
    });
    if (!row) throw notFound();
    return view(row);
  }

  /** Releases the picked channels and nothing else. */
  async accept(
    user: UserContext,
    id: string,
    input: z.infer<typeof acceptInput>,
    locale: Locale,
  ) {
    requireActive(user);
    const channelIds = [...new Set(input.shareChannelIds)];
    if (!channelIds.length && !input.allowMessaging)
      throw badField(
        'shareChannelIds',
        'Choose a contact detail or allow messages',
      );
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
    if (expiresAt && expiresAt <= new Date())
      throw badField('expiresAt', 'Choose a date in the future');

    const connectionId = await this.prisma.$transaction(async (db) => {
      const request = await this.answerable(db, user, id);
      const { requesterId, purpose } = request;
      const requester = await db.user.findUniqueOrThrow({
        where: { id: requesterId },
      });
      if (requester.status !== 'ACTIVE')
        throw closed('This person can no longer be contacted');
      const owned = await db.contactChannel.count({
        where: {
          id: { in: channelIds },
          entity: { profile: { userId: user.id } },
        },
      });
      if (owned !== channelIds.length)
        throw badField('shareChannelIds', 'Unknown contact detail');

      const policyId = await this.consents.noticeId(
        db,
        input.policyVersion,
        locale,
      );
      const [userLowId, userHighId] = pair(user.id, requesterId);
      const connection = await db.connection.create({
        data: { contactRequestId: id, userLowId, userHighId },
      });
      for (const channelId of channelIds)
        await db.contactPermission.create({
          data: {
            connectionId: connection.id,
            grantorId: user.id,
            granteeId: requesterId,
            channelId,
            purpose,
            expiresAt,
            consentRecordId: await grant(
              db,
              user.id,
              'CONTACT_SHARING',
              { connectionId: connection.id, channelId, purpose },
              policyId,
            ),
          },
        });
      if (input.allowMessaging)
        await db.conversation.create({
          data: {
            contactRequestId: id,
            conversationParticipants: {
              create: [{ userId: user.id }, { userId: requesterId }],
            },
          },
        });
      await db.contactRequest.update({
        where: { id },
        data: { status: 'ACCEPTED', respondedAt: new Date() },
      });
      await notify(
        db,
        requesterId,
        'request_accepted',
        `/contacts/${connection.id}`,
      );
      return connection.id;
    });
    return this.connections.get(user, connectionId);
  }

  async reject(
    user: UserContext,
    id: string,
    input: z.infer<typeof rejectInput>,
  ) {
    await this.prisma.$transaction(async (db) => {
      const request = await this.answerable(db, user, id);
      await db.contactRequest.update({
        where: { id },
        data: { status: 'REJECTED', respondedAt: new Date() },
      });
      if (input.reportReason)
        await report(
          db,
          user,
          { userId: request.requesterId, quote: request.message ?? undefined },
          { reason: input.reportReason, alsoBlock: false },
        );
      if (input.blockRequester)
        await blockUser(db, user.id, request.requesterId);
    });
    return this.get(user, id);
  }

  async withdraw(user: UserContext, id: string) {
    const { count } = await this.prisma.contactRequest.updateMany({
      where: {
        id,
        requesterId: user.id,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      data: { status: 'WITHDRAWN', respondedAt: new Date() },
    });
    const row = await this.get(user, id);
    if (!count) throw closed('This request is already closed');
    return row;
  }

  /** The request, locked, if this person may still answer it. */
  private async answerable(db: Db, user: UserContext, id: string) {
    const found = await db.contactRequest.findFirst({
      where: { id, recipientUserId: user.id },
    });
    if (!found) throw notFound();
    await lockPair(db, user.id, found.requesterId);
    const request = await db.contactRequest.findUniqueOrThrow({
      where: { id },
    });
    if (request.status !== 'PENDING' || request.expiresAt <= new Date())
      throw closed('This request is already closed');
    return request;
  }

  /** Looks at the two people, not the profile, so a second profile is no way around a no. */
  private async checkHistory(db: Db, userId: string, recipientId: string) {
    const [userLowId, userHighId] = pair(userId, recipientId);
    const now = new Date();
    const connection = await db.connection.findFirst({
      where: { userLowId, userHighId },
      orderBy: { createdAt: 'desc' },
    });
    if (connection && !connection.revokedAt)
      throw new Problem(409, 'ALREADY_CONNECTED', 'You are already connected');
    const pending = await db.contactRequest.count({
      where: {
        status: 'PENDING',
        expiresAt: { gt: now },
        OR: [
          { requesterId: userId, recipientUserId: recipientId },
          { requesterId: recipientId, recipientUserId: userId },
        ],
      },
    });
    if (pending)
      throw new Problem(
        409,
        'ALREADY_PENDING',
        'There is already an open request between you',
      );
    const last = await db.contactRequest.findFirst({
      where: {
        requesterId: userId,
        recipientUserId: recipientId,
        status: { not: 'ACCEPTED' },
      },
      orderBy: { createdAt: 'desc' },
    });
    const ended = [
      last && (last.respondedAt ?? last.expiresAt),
      connection?.revokedById === recipientId ? connection.revokedAt : null,
    ].flatMap((d) => (d ? [d.getTime()] : []));
    const again = new Date(Math.max(0, ...ended) + COOLDOWN_MS);
    if (ended.length && again > now)
      throw tryAfter(
        'COOLDOWN_ACTIVE',
        'You asked this person before. Wait before asking again.',
        again,
      );
    // An unanswered request that ran out must not block the next one.
    await db.contactRequest.updateMany({
      where: {
        requesterId: userId,
        recipientUserId: recipientId,
        status: 'PENDING',
        expiresAt: { lte: now },
      },
      data: { status: 'EXPIRED' },
    });
  }

  /** The same words to many people is how unwanted offers look. A moderator decides. */
  private async watchForSpam(db: Db, userId: string, message: string | null) {
    if (!message) return;
    const since = new Date(Date.now() - DAY_MS);
    const kind = 'same_text_to_many_people';
    const [same, told] = await Promise.all([
      db.contactRequest.count({
        where: { requesterId: userId, message, createdAt: { gt: since } },
      }),
      db.riskSignal.count({
        where: { userId, kind, createdAt: { gt: since } },
      }),
    ]);
    if (same >= SAME_TEXT_PEOPLE && !told)
      await db.riskSignal.create({ data: { userId, kind, score: 35 } });
  }

  private page(
    where: Prisma.ContactRequestWhereInput,
    paging: Paging,
    user: UserContext,
  ) {
    return pageOf(
      this.cursors,
      { requests: user.id, where: Object.keys(where) },
      paging,
      (window) =>
        this.prisma.contactRequest.findMany({
          where,
          include,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          ...window,
        }),
      view,
    );
  }
}

const closed = (title: string) => new Problem(409, 'REQUEST_CLOSED', title);

/** A request that ran out counts as expired before the worker has marked it. */
function withStatus(
  status: RequestStatus | undefined,
): Prisma.ContactRequestWhereInput {
  const now = new Date();
  if (status === 'PENDING') return { status, expiresAt: { gt: now } };
  if (status === 'EXPIRED')
    return {
      OR: [{ status }, { status: 'PENDING', expiresAt: { lte: now } }],
    };
  return { status };
}

const view = (r: Row) =>
  compact({
    id: r.id,
    status:
      r.status === 'PENDING' && r.expiresAt <= new Date()
        ? ('EXPIRED' as const)
        : r.status,
    purpose: r.purpose,
    message: r.message,
    requester: requesterRef(r.requester),
    target: personRef(r.targetEntity),
    createdAt: r.createdAt.toISOString(),
    expiresAt: r.expiresAt.toISOString(),
    respondedAt: r.respondedAt?.toISOString(),
  });
