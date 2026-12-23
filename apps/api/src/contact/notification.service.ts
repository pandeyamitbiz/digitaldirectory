import { Injectable } from '@nestjs/common';
import type { UserContext } from '../account/user-context.js';
import { type Paging, pageOf } from '../admin/paging.js';
import { CursorService } from '../common/cursor.js';
import type { Locale } from '../common/locale.js';
import { compact } from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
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
