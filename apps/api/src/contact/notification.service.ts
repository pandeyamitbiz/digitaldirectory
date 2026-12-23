import { Injectable } from '@nestjs/common';
import type { UserContext } from '../account/user-context.js';
import { type Paging, pageOf } from '../admin/paging.js';
import { CursorService } from '../common/cursor.js';
import type { Locale } from '../common/locale.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { OrgMemberRole } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

type Db = Prisma.TransactionClient;

/**
 * Texts a phone may show on its lock screen, so they hold no name, number or
 * message. (E14-06)
 */
const TEXTS = {
  request_received: {
    en: 'You have a new contact request',
    hi: 'आपको एक नया संपर्क अनुरोध मिला है',
  },
  request_accepted: {
    en: 'A contact request was accepted',
    hi: 'एक संपर्क अनुरोध स्वीकार हुआ',
  },
  message_received: {
    en: 'You have a new message',
    hi: 'आपको एक नया संदेश मिला है',
  },
  enquiry_received: {
    en: 'A customer wrote to your business',
    hi: 'एक ग्राहक ने आपके व्यवसाय को लिखा है',
  },
  business_invite: {
    en: 'You are invited to help run a business',
    hi: 'आपको एक व्यवसाय सँभालने में मदद के लिए बुलाया गया है',
  },
  claim_decided: {
    en: 'We checked your business claim',
    hi: 'हमने व्यवसाय पर आपके दावे की जाँच कर ली है',
  },
  business_reviewed: {
    en: 'We checked your business listing',
    hi: 'हमने आपके व्यवसाय की जानकारी जाँच ली है',
  },
  verification_decided: {
    en: 'We finished a verification you asked for',
    hi: 'आपकी माँगी हुई जाँच पूरी हो गई है',
  },
  verification_expiring: {
    en: 'One of your badges ends in 30 days',
    hi: 'आपका एक बैज 30 दिन में ख़त्म होगा',
  },
  verification_expired: {
    en: 'One of your badges has ended',
    hi: 'आपका एक बैज ख़त्म हो गया है',
  },
  moderation_action: {
    en: 'Our team made a decision about your account',
    hi: 'हमारी टीम ने आपके खाते के बारे में फ़ैसला लिया है',
  },
  other: { en: 'You have a new notice', hi: 'आपके लिए एक नई सूचना है' },
};
type Key = Exclude<keyof typeof TEXTS, 'other' | 'moderation_action'>;

export const notify = (
  db: Db,
  userId: string,
  templateKey: Key,
  link: string,
) => db.notification.create({ data: { userId, templateKey, data: { link } } });

/** One notice until the person looks, not one for each message. */
export async function notifyOnce(
  db: Db,
  userId: string,
  templateKey: Key,
  link: string,
): Promise<void> {
  const waiting = await db.notification.count({
    where: {
      userId,
      templateKey,
      readAt: null,
      data: { path: ['link'], equals: link },
    },
  });
  if (!waiting) await notify(db, userId, templateKey, link);
}

/** Tells everyone in a business with one of these roles. */
export async function notifyBusiness(
  db: Db,
  organizationId: string,
  roles: OrgMemberRole[],
  templateKey: Key,
  link: string,
): Promise<void> {
  const members = await db.organizationMember.findMany({
    where: {
      organizationId,
      role: { in: roles },
      status: 'ACTIVE',
      user: { status: 'ACTIVE' },
    },
  });
  for (const { userId } of members)
    await notifyOnce(db, userId, templateKey, link);
}

/** News about a badge, for the person or the owners of the business that has it. */
export async function notifyListingOwners(
  db: Db,
  entityId: string,
  templateKey: Key,
): Promise<void> {
  const link = '/account/verification';
  const profile = await db.profile.findUnique({ where: { entityId } });
  if (profile) await notify(db, profile.userId, templateKey, link);
  else await notifyBusiness(db, entityId, ['OWNER'], templateKey, link);
}

@Injectable()
export class NotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
  ) {}

  list(user: UserContext, paging: Paging, locale: Locale) {
    return pageOf(
      this.cursors,
      { notifications: user.id },
      paging,
      (window) =>
        this.prisma.notification.findMany({
          where: { userId: user.id },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          ...window,
        }),
      (n) =>
        compact({
          id: n.id,
          kind: n.templateKey,
          title: (TEXTS[n.templateKey as keyof typeof TEXTS] ?? TEXTS.other)[
            locale
          ],
          link: (n.data as { link?: string } | null)?.link,
          createdAt: n.createdAt.toISOString(),
          readAt: n.readAt?.toISOString(),
        }),
    );
  }

  async markRead(user: UserContext) {
    await this.prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
  }
}
