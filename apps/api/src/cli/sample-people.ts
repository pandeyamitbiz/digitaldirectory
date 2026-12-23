import { encryptField } from '../admin/secrets.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { seedId } from './seed-lib.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const id = (slug: string) => seedId('sample-crm', slug);
const business = (slug: string) => seedId('entity', slug);
const days = (n: number) => new Date(Date.now() + n * DAY_MS);

/** Nobody can have these numbers: Indian mobile numbers never start with 0. */
const PEOPLE = [
  { key: 'asha', name: 'Sample Asha', phone: '+910000000101', since: -95 },
  { key: 'imran', name: 'Sample Imran', phone: '+910000000102', since: -60 },
  { key: 'meena', name: 'Sample Meena', phone: '+910000000103', since: -41 },
  { key: 'ravi', name: 'Sample Ravi', phone: '+910000000104', since: -12 },
  {
    key: 'spam',
    name: 'Sample Quick Loans',
    phone: '+910000000105',
    since: -3,
  },
] as const;

/**
 * Invented accounts, cases and plans, so that every screen of the portal has
 * something to show. Running it again adds nothing and changes nothing.
 */
export async function samplePeople(
  prisma: PrismaService,
  encryptionKey: string,
): Promise<void> {
  await prisma.$transaction(
    async (db) => {
      await accounts(db, encryptionKey);
      await cases(db);
      await catalogue(db);
      await usage(db);
    },
    { timeout: 60_000 },
  );
}

async function accounts(db: Prisma.TransactionClient, key: string) {
  await db.user.createMany({
    data: PEOPLE.map((p) => ({
      id: id(p.key),
      phoneCiphertext: encryptField(p.phone, key),
      phoneHash: `sample-${p.key}`,
      phoneVerifiedAt: days(p.since),
      trustTier:
        p.key === 'spam'
          ? 'SUSPICIOUS'
          : p.since < -90
            ? 'ESTABLISHED'
            : 'NEWLY_VERIFIED',
      createdAt: days(p.since),
    })),
    skipDuplicates: true,
  });
  await db.directoryEntity.createMany({
    data: PEOPLE.map((p) => ({
      id: id(`profile-${p.key}`),
      type: 'PROFILE' as const,
      status: 'DRAFT' as const,
      displayName: p.name,
    })),
    skipDuplicates: true,
  });
  await db.profile.createMany({
    data: PEOPLE.map((p) => ({
      entityId: id(`profile-${p.key}`),
      userId: id(p.key),
      type: 'PERSONAL' as const,
    })),
    skipDuplicates: true,
  });
  await db.riskSignal.createMany({
    data: [
      { id: id('risk-1'), kind: 'many_requests_in_an_hour', score: 40 },
      { id: id('risk-2'), kind: 'same_text_to_many_people', score: 35 },
    ].map((r) => ({ ...r, userId: id('spam') })),
    skipDuplicates: true,
  });
}

async function cases(db: Prisma.TransactionClient) {
  await db.moderationCase.createMany({
    data: [
      {
        id: id('case-spam'),
        subjectUserId: id('spam'),
        severity: 'HIGH',
        dueAt: days(1),
      },
      {
        id: id('case-listing'),
        subjectEntityId: business('sample-mobile-point'),
        severity: 'MEDIUM',
        dueAt: days(3),
      },
    ],
    skipDuplicates: true,
  });
  await db.abuseReport.createMany({
    data: [
      {
        id: id('report-spam-1'),
        caseId: id('case-spam'),
        reporterId: id('asha'),
        reportedUserId: id('spam'),
        reason: 'FRAUD',
        details: 'Sample report: asked for a fee before a loan.',
      },
      {
        id: id('report-spam-2'),
        caseId: id('case-spam'),
        reporterId: id('meena'),
        reportedUserId: id('spam'),
        reason: 'SPAM',
        details: 'Sample report: the same message three times.',
      },
      {
        id: id('report-listing'),
        caseId: id('case-listing'),
        reporterId: id('ravi'),
        entityId: business('sample-mobile-point'),
        reason: 'WRONG_INFORMATION',
        details: 'Sample report: the shop has moved.',
      },
    ],
    skipDuplicates: true,
  });
  await db.verificationRecord.createMany({
    data: [
      {
        id: id('verification-care'),
        entityId: business('sample-care-medical'),
        type: 'CREDENTIAL',
        scope: 'Sample drug licence',
        method: 'pending',
      },
    ],
    skipDuplicates: true,
  });
  await db.businessClaim.createMany({
    data: [
      {
        id: id('claim-kisan'),
        organizationId: business('sample-kisan-beej'),
        claimantId: id('imran'),
      },
    ],
    skipDuplicates: true,
  });
  await db.privacyRequest.createMany({
    data: [
      {
        id: id('privacy-correct'),
        userId: id('meena'),
        type: 'CORRECTION',
        details: 'Sample request: my name is spelled wrong.',
        dueAt: days(27),
      },
      {
        id: id('privacy-letter'),
        type: 'GRIEVANCE',
        details: 'Sample letter: nobody answered my last request.',
        dueAt: days(9),
      },
    ],
    skipDuplicates: true,
  });
}

async function catalogue(db: Prisma.TransactionClient) {
  await db.skill.createMany({
    data: [
      { slug: 'sample-ac-repair', name: 'Sample: AC repair' },
      { slug: 'sample-maths-tuition', name: 'Sample: maths tuition' },
    ].map((s) => ({ id: id(s.slug), ...s })),
    skipDuplicates: true,
  });
  await db.community.createMany({
    data: [
      {
        id: id('community'),
        name: 'Sample Riverside Residents',
        kind: 'HOUSING_SOCIETY',
        description: 'Invented for this project.',
        ownerId: id('asha'),
        status: 'PUBLISHED',
      },
    ],
    skipDuplicates: true,
  });
  await db.communityMember.createMany({
    data: (['asha', 'imran', 'meena'] as const).map((key) => ({
      communityId: id('community'),
      userId: id(key),
      role: key === 'asha' ? 'administrator' : 'member',
      status: 'ACTIVE' as const,
    })),
    skipDuplicates: true,
  });
  await db.plan.createMany({
    data: [
      {
        id: id('plan'),
        key: 'sample_business',
        name: 'Sample business plan',
        pricePaise: 19900,
        interval: 'MONTH',
        features: ['Sample feature: opening hours for each branch'],
        isActive: false,
      },
    ],
    skipDuplicates: true,
  });
  await db.subscription.createMany({
    data: [
      {
        id: id('subscription'),
        planId: id('plan'),
        userId: id('asha'),
        organizationId: business('sample-cool-care'),
        status: 'ACTIVE',
        currentPeriodEnd: days(18),
      },
    ],
    skipDuplicates: true,
  });
  await db.payment.createMany({
    data: [
      {
        id: id('payment'),
        subscriptionId: id('subscription'),
        amountPaise: 19900,
        status: 'CAPTURED',
        gatewayRef: 'sample-payment',
        invoiceNumber: 'SAMPLE-1',
        paidAt: days(-12),
      },
    ],
    skipDuplicates: true,
  });
  await db.policyDocument.createMany({
    data: [
      {
        id: id('policy'),
        key: 'privacy-notice',
        version: '0.1',
        locale: 'en',
        body: 'Sample text. A lawyer has to write the real notice.',
        effectiveAt: days(-100),
      },
    ],
    skipDuplicates: true,
  });
  // The sample notice may stand on another id when someone added version 0.1 by hand.
  const policy = await db.policyDocument.findUniqueOrThrow({
    where: {
      key_version_locale: {
        key: 'privacy-notice',
        version: '0.1',
        locale: 'en',
      },
    },
  });
  await db.consentRecord.createMany({
    data: (['asha', 'imran', 'meena', 'ravi'] as const).map((key) => ({
      id: id(`consent-${key}`),
      userId: id(key),
      purpose: 'DISCOVERABILITY' as const,
      scope: {},
      policyId: policy.id,
      source: 'sample',
      status: key === 'ravi' ? ('WITHDRAWN' as const) : ('GRANTED' as const),
      withdrawnAt: key === 'ravi' ? days(-1) : null,
    })),
    skipDuplicates: true,
  });
  await db.cmsPage.createMany({
    data: [
      {
        slug: 'sample-help',
        locale: 'en',
        title: 'Sample: how to correct a listing',
        body: 'Sample text for a help page.',
      },
    ],
    skipDuplicates: true,
  });
  await db.notificationTemplate.createMany({
    data: [
      {
        key: 'sample_request_received',
        channel: 'PUSH',
        locale: 'en',
        title: 'Sample',
        body: 'Sample: someone asks to contact you.',
        isActive: false,
      },
    ],
    skipDuplicates: true,
  });
  await db.abuseLimit.createMany({
    data: (
      [
        ['UNVERIFIED', 0],
        ['NEWLY_VERIFIED', 5],
        ['ESTABLISHED', 20],
        ['SUSPICIOUS', 0],
      ] as const
    ).map(([tier, value]) => ({
      tier,
      key: 'sample_contact_requests',
      value,
    })),
    skipDuplicates: true,
  });
}

async function usage(db: Prisma.TransactionClient) {
  const searches = [
    ['sample cooler repair', 3, 1],
    ['sample coaching', 2, null],
    ['sample dentist', 0, null],
    ['sample dentist', 0, null],
    ['sample passport office', 0, null],
  ] as const;
  await db.searchQueryLog.createMany({
    data: searches.map(([sanitizedQuery, resultCount, clickedPosition], i) => ({
      id: id(`search-${i}`),
      sanitizedQuery,
      locale: 'en',
      resultCount,
      clickedPosition,
      createdAt: days(-1 - i),
    })),
    skipDuplicates: true,
  });
}
