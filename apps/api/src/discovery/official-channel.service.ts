import { Inject, Injectable } from '@nestjs/common';
import { channelHash } from '../common/channel.js';
import type { Locale } from '../common/locale.js';
import { CONFIG, type AppEnv } from '../config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  compact,
  guestVisible,
  indiaDate,
  summaryInclude,
  summaryView,
} from './entity-view.js';

const ADVICE = {
  official: {
    en: 'This contact is listed in the official directory.',
    hi: 'यह संपर्क आधिकारिक डायरेक्टरी में दर्ज है।',
  },
  unknown: {
    en: 'We could not find this in the official directory. Do not share an OTP, PIN or payment with it. Look up the office here and use the listed contact.',
    hi: 'यह आधिकारिक डायरेक्टरी में नहीं मिला। इसे OTP, PIN या पैसे न दें। कार्यालय को यहाँ खोजें और दर्ज संपर्क का उपयोग करें।',
  },
};

@Injectable()
export class OfficialChannelService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  /**
   * Looks only at public channels of public institutions. A person's or a
   * business's number gets exactly the answer an unused number gets.
   */
  async check(value: string, locale: Locale) {
    const channel = await this.prisma.contactChannel.findFirst({
      where: {
        valueHash: channelHash(value, this.config.CHANNEL_HASH_KEY),
        visibility: 'PUBLIC',
        entityType: { in: ['DEPARTMENT', 'DESIGNATION', 'HELPLINE'] },
        entity: {
          AND: [
            guestVisible,
            {
              OR: [
                { emergencyListing: { is: null } },
                { emergencyListing: { is: { serviceClass: 'OFFICIAL' } } },
              ],
            },
          ],
        },
      },
      include: { entity: { include: summaryInclude } },
    });
    if (!channel) return { isOfficial: false, advice: ADVICE.unknown[locale] };
    return compact({
      isOfficial: true,
      entity: summaryView(channel.entity, locale),
      lastConfirmedAt: indiaDate(channel.lastConfirmedAt),
      advice: ADVICE.official[locale],
    });
  }
}
