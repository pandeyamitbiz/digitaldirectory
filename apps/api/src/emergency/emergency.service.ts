import { Inject, Injectable } from '@nestjs/common';
import { CONFIG, type AppEnv } from '../config.js';
import { DirectoryService } from '../discovery/directory.service.js';
import {
  categoryView,
  channelView,
  compact,
  freshness,
  guestVisible,
  indiaDate,
  locationRef,
  publicChannels,
} from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { canonicalJson, sha256, signBundle } from './bundle-signature.js';

const STALE_AFTER_DAYS = 30;

@Injectable()
export class EmergencyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  /** National contacts, plus those for the chosen place. Official ones come first. */
  async list(
    locationId: string | undefined,
    where: Prisma.EmergencyListingWhereInput = {},
  ) {
    const path = await this.directory.locationPath(locationId);
    const rows = await this.prisma.emergencyListing.findMany({
      where: {
        AND: [where, { approvedAt: { not: null }, entity: guestVisible }],
      },
      include: {
        category: true,
        entity: {
          include: {
            location: true,
            source: true,
            contactChannels: publicChannels,
          },
        },
      },
      orderBy: [
        { isNational: 'desc' },
        { serviceClass: 'asc' },
        { sortOrder: 'asc' },
        { entityId: 'asc' },
      ],
    });
    return rows
      .filter((r) => {
        if (r.isNational) return true;
        const at = r.entity.location?.path;
        return Boolean(
          path && at && (at.startsWith(path) || path.startsWith(at)),
        );
      })
      .map((r) =>
        compact({
          id: r.entityId,
          displayName: r.entity.displayName,
          displayNameHi: r.entity.displayNameHi,
          category: categoryView(r.category),
          serviceClass: r.serviceClass,
          isNational: r.isNational,
          is24x7: r.is24x7,
          channels: r.entity.contactChannels.map(channelView),
          location: r.entity.location
            ? locationRef(r.entity.location)
            : undefined,
          freshness: freshness(r.entity),
        }),
      );
  }

  /** The version changes with the content and once a day, so a daily sync also renews staleAfter. */
  async offlineBundle(locationId: string | undefined, now = new Date()) {
    const items = await this.list(locationId, {
      offlineEligible: true,
      serviceClass: 'OFFICIAL',
    });
    const unsigned = {
      version: `${indiaDate(now)}-${sha256(canonicalJson(items)).slice(0, 16)}`,
      generatedAt: now.toISOString(),
      staleAfter: new Date(
        now.getTime() + STALE_AFTER_DAYS * 24 * 60 * 60 * 1000,
      ).toISOString(),
      items,
    };
    return {
      ...unsigned,
      signature: signBundle(unsigned, this.config.OFFLINE_SIGNING_KEY),
    };
  }
}
