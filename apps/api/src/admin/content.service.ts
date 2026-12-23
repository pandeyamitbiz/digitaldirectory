import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CursorService } from '../common/cursor.js';
import { notFound, Problem } from '../common/problem.js';
import { compact } from '../discovery/entity-view.js';
import type {
  CmsPage,
  NotificationTemplate,
  PolicyDocument,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AdminContext } from './admin-context.js';
import { audit } from './audit.js';
import { type Paging, pageOf } from './paging.js';

const locale = z.enum(['en', 'hi']);
const body = z.string().trim().min(1).max(50_000);

export const slugParam = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use small letters, digits and -')
  .max(80);
export const localeQuery = z.object({ locale });
export const pageInput = z.strictObject({
  locale,
  title: z.string().trim().min(2).max(200),
  body,
  isPublished: z.boolean(),
});
export const policyInput = z.strictObject({
  key: z.enum(['privacy-notice', 'terms']),
  version: z
    .string()
    .trim()
    .regex(/^\d+(\.\d+){0,2}$/, 'Use a number such as 1.2'),
  locale,
  body,
  effectiveAt: z.iso.datetime({ offset: true }),
});
export const templateInput = z.strictObject({
  key: z
    .string()
    .trim()
    .regex(/^[a-z][a-z0-9_]{2,60}$/, 'Use small letters, digits and _'),
  channel: z.enum(['PUSH', 'SMS', 'EMAIL', 'IN_APP']),
  locale,
  title: z.string().trim().max(200).optional(),
  body: z.string().trim().min(1).max(2000),
  dltTemplateId: z
    .string()
    .trim()
    .regex(/^\d{10,25}$/, 'Use the digits of the DLT template id')
    .optional(),
  isActive: z.boolean(),
});

/** Help pages, policies and message texts. */
@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: CursorService,
  ) {}

  pages(paging: Paging) {
    return pageOf(
      this.cursors,
      {},
      paging,
      (window) =>
        this.prisma.cmsPage.findMany({
          orderBy: [{ slug: 'asc' }, { locale: 'asc' }],
          ...window,
        }),
      pageView,
    );
  }

  savePage(
    admin: AdminContext,
    slug: string,
    { locale, ...data }: z.infer<typeof pageInput>,
  ) {
    return this.prisma.$transaction(async (db) => {
      const where = { slug_locale: { slug, locale } };
      const before = await db.cmsPage.findUnique({ where });
      const page = await db.cmsPage.upsert({
        where,
        create: { slug, locale, ...data },
        update: data,
      });
      await audit(db, admin, before ? 'page.updated' : 'page.created', {
        objectType: 'cms_page',
        objectId: page.id,
        metadata: { slug, locale, ...(before ? { before: before.body } : {}) },
      });
      return pageView(page);
    });
  }

  deletePage(admin: AdminContext, slug: string, locale: 'en' | 'hi') {
    return this.prisma.$transaction(async (db) => {
      const where = { slug_locale: { slug, locale } };
      const page = await db.cmsPage.findUnique({ where });
      if (!page) throw notFound();
      await db.cmsPage.delete({ where });
      await audit(db, admin, 'page.deleted', {
        objectType: 'cms_page',
        objectId: page.id,
        metadata: { slug, locale, before: page.body },
      });
    });
  }

  async policies() {
    const rows = await this.prisma.policyDocument.findMany({
      orderBy: [{ key: 'asc' }, { effectiveAt: 'desc' }, { locale: 'asc' }],
    });
    return { items: rows.map(policyView) };
  }

  /** A policy is never edited: people agreed to its exact words. A change is a new version. */
  addPolicy(admin: AdminContext, input: z.infer<typeof policyInput>) {
    return this.prisma.$transaction(async (db) => {
      const { key, version, locale } = input;
      if (
        await db.policyDocument.findUnique({
          where: { key_version_locale: { key, version, locale } },
        })
      )
        throw new Problem(
          409,
          'DUPLICATE',
          'This version exists. Use a new version number',
        );
      const policy = await db.policyDocument.create({ data: input });
      await audit(db, admin, 'policy.added', {
        objectType: 'policy_document',
        objectId: policy.id,
        metadata: { key, version, locale },
      });
      return policyView(policy);
    });
  }

  deletePolicy(admin: AdminContext, id: string) {
    return this.prisma.$transaction(async (db) => {
      const policy = await db.policyDocument.findUnique({
        where: { id },
        include: { _count: { select: { consentRecords: true } } },
      });
      if (!policy) throw notFound();
      if (policy.effectiveAt <= new Date() || policy._count.consentRecords)
        throw new Problem(
          409,
          'IN_USE',
          'This version is already in effect, so it stays on record',
        );
      await db.policyDocument.delete({ where: { id } });
      await audit(db, admin, 'policy.deleted', {
        objectType: 'policy_document',
        objectId: id,
        metadata: { key: policy.key, version: policy.version },
      });
    });
  }

  async templates() {
    const rows = await this.prisma.notificationTemplate.findMany({
      orderBy: [{ key: 'asc' }, { channel: 'asc' }, { locale: 'asc' }],
    });
    return { items: rows.map(templateView) };
  }

  saveTemplate(admin: AdminContext, input: z.infer<typeof templateInput>) {
    return this.prisma.$transaction(async (db) => {
      const { key, channel, locale } = input;
      const where = { key_channel_locale: { key, channel, locale } };
      const data = {
        title: input.title ?? null,
        body: input.body,
        dltTemplateId: input.dltTemplateId ?? null,
        isActive: input.isActive,
      };
      const before = await db.notificationTemplate.findUnique({ where });
      const template = await db.notificationTemplate.upsert({
        where,
        create: { key, channel, locale, ...data },
        update: data,
      });
      await audit(db, admin, before ? 'template.updated' : 'template.created', {
        objectType: 'notification_template',
        objectId: template.id,
        metadata: { key, channel, locale, before: before?.body ?? null },
      });
      return templateView(template);
    });
  }

  deleteTemplate(admin: AdminContext, id: string) {
    return this.prisma.$transaction(async (db) => {
      const template = await db.notificationTemplate.findUnique({
        where: { id },
      });
      if (!template) throw notFound();
      await db.notificationTemplate.delete({ where: { id } });
      await audit(db, admin, 'template.deleted', {
        objectType: 'notification_template',
        objectId: id,
        metadata: { key: template.key, before: template.body },
      });
    });
  }
}

const pageView = (p: CmsPage) => ({
  slug: p.slug,
  locale: p.locale,
  title: p.title,
  body: p.body,
  isPublished: p.isPublished,
  updatedAt: p.updatedAt.toISOString(),
});
const policyView = (p: PolicyDocument) => ({
  id: p.id,
  key: p.key,
  version: p.version,
  locale: p.locale,
  body: p.body,
  effectiveAt: p.effectiveAt.toISOString(),
});
const templateView = (t: NotificationTemplate) =>
  compact({
    id: t.id,
    key: t.key,
    channel: t.channel,
    locale: t.locale,
    title: t.title,
    body: t.body,
    dltTemplateId: t.dltTemplateId,
    isActive: t.isActive,
  });
