import { Inject, Injectable } from '@nestjs/common';
import { DAY_MS, peopleLimit } from '../account/limits.js';
import { keyedHash } from '../account/tokens.js';
import type { UserContext } from '../account/user-context.js';
import { Problem, tryAfter } from '../common/problem.js';
import { CONFIG, type AppEnv } from '../config.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  profileDetail,
  profileInclude,
  type ProfileRow,
  profileSummary,
} from './profile-view.js';
import { listedPerson, visibleTo } from './visible.js';

/** People as other signed-in accounts see them. */
@Injectable()
export class PeopleViewService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  /** Null when there is no such person for this viewer. The caller answers 404 for every reason alike. */
  async detail(
    viewer: UserContext,
    id: string,
    openNow: () => Promise<boolean | null | undefined>,
  ) {
    const row = await this.prisma.directoryEntity.findFirst({
      where: { AND: [visibleTo(viewer.id), { id, type: 'PROFILE' }] },
      include: profileInclude,
    });
    if (!row) return null;
    const { userId } = row.profile!;
    const connected = await this.isConnected(viewer.id, userId);
    if (userId !== viewer.id && !connected) await this.countSeen(viewer, [id]);
    return profileDetail(row, connected ? 'CONNECTION' : 'STRANGER', {
      openNow: await openNow(),
      canRequestContact: !connected && this.mayAsk(viewer, row),
      acceptedPurposes: await this.acceptedPurposes(row),
    });
  }

  async summaries(viewer: UserContext, ids: string[]) {
    const rows = await this.prisma.directoryEntity.findMany({
      where: { AND: [listedPerson(viewer.id), { id: { in: ids } }] },
      include: profileInclude,
    });
    await this.countSeen(
      viewer,
      rows.filter((r) => r.profile!.userId !== viewer.id).map((r) => r.id),
    );
    return rows.map(
      (row) =>
        [
          row.id,
          (openNow?: boolean | null) =>
            profileSummary(row, {
              openNow,
              canRequestContact: this.mayAsk(viewer, row),
            }),
        ] as const,
    );
  }

  /** Purposes this person accepts, with sales offers only while that consent stands. */
  async acceptedPurposes(
    row: { profile: Prisma.ProfileGetPayload<object> | null },
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<string[]> {
    const { acceptedPurposes, userId } = row.profile!;
    const offers = await db.consentRecord.count({
      where: { userId, purpose: 'COMMERCIAL_CONTACT', status: 'GRANTED' },
    });
    return [...acceptedPurposes, ...(offers ? ['COMMERCIAL_OFFER'] : [])];
  }

  async isConnected(a: string, b: string): Promise<boolean> {
    const [userLowId, userHighId] = pair(a, b);
    return Boolean(
      await this.prisma.connection.findFirst({
        where: { userLowId, userHighId, revokedAt: null },
      }),
    );
  }

  private mayAsk(viewer: UserContext, row: ProfileRow): boolean {
    const { profile, isDiscoverable } = row;
    return (
      isDiscoverable &&
      profile!.acceptsRequests &&
      profile!.userId !== viewer.id
    );
  }

  /**
   * Stops copying of the directory. Someone already seen today does not count
   * again. (PRD SEC-003, SEC-013)
   */
  private async countSeen(viewer: UserContext, ids: string[]): Promise<void> {
    if (!ids.length) return;
    const hashes = ids.map((id) =>
      keyedHash(this.config.ACCOUNT_SECRET, 'seen', `${viewer.id}|${id}`),
    );
    const since = new Date(Date.now() - DAY_MS);
    const limitReached = await this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM users WHERE id = ${viewer.id}::uuid FOR UPDATE`;
      const seen = await db.profileView.findMany({
        where: { viewerId: viewer.id, seenAt: { gt: since } },
        orderBy: { seenAt: 'asc' },
      });
      const known = new Set(seen.map((s) => s.profileHash));
      const fresh = hashes.filter((h) => !known.has(h));
      if (!fresh.length) return null;
      if (seen.length + fresh.length > (await peopleLimit(db, viewer))) {
        const kind = 'people_limit_reached';
        const told = await db.riskSignal.count({
          where: { userId: viewer.id, kind, createdAt: { gt: since } },
        });
        if (!told)
          await db.riskSignal.create({
            data: { userId: viewer.id, kind, score: 30 },
          });
        return new Date((seen[0]?.seenAt.getTime() ?? Date.now()) + DAY_MS);
      }
      await db.profileView.deleteMany({
        where: { viewerId: viewer.id, profileHash: { in: fresh } },
      });
      await db.profileView.createMany({
        data: fresh.map((profileHash) => ({
          viewerId: viewer.id,
          profileHash,
        })),
      });
      return null;
    });
    if (limitReached)
      throw tryAfter(
        PEOPLE_LIMIT,
        'You have seen many people today. Try again later.',
        limitReached,
      );
  }
}

export const PEOPLE_LIMIT = 'PEOPLE_LIMIT_REACHED';
export const isPeopleLimit = (error: unknown) =>
  error instanceof Problem && error.code === PEOPLE_LIMIT;

/** Connections are stored once, lower id first. */
export const pair = (a: string, b: string): [string, string] =>
  a < b ? [a, b] : [b, a];
