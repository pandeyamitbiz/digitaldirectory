import { atWork } from '../business/access.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { Locale } from '../common/locale.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** A listing this long past its review date is shown as expired, not only as due. */
const EXPIRED_AFTER_DAYS = 90;

/**
 * What a guest may read: published public listings. People are never included,
 * and an emergency listing needs its second-person approval first.
 */
export const guestVisible = {
  status: 'PUBLISHED',
  type: { not: 'PROFILE' },
  OR: [
    { emergencyListing: { is: null } },
    { emergencyListing: { is: { approvedAt: { not: null } } } },
  ],
} satisfies Prisma.DirectoryEntityWhereInput;

/** Published contact points only. The database also refuses a readable value on any other channel. */
export const publicChannels = {
  where: { visibility: 'PUBLIC' },
  orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
} satisfies Prisma.DirectoryEntity$contactChannelsArgs;

/** One person of the business whose account works, if there is any. */
export const someoneAnswers = {
  organizationMembers: { where: atWork, take: 1 },
} satisfies Prisma.OrganizationInclude;

export const summaryInclude = {
  location: true,
  source: true,
  entityCategories: {
    include: { category: true },
    orderBy: { isPrimary: 'desc' },
  },
  emergencyListing: { include: { category: true } },
  verificationRecords: { where: { status: 'VERIFIED' } },
  organization: { select: { claimState: true, ...someoneAnswers } },
} satisfies Prisma.DirectoryEntityInclude;

export const designationInclude = {
  jurisdiction: { include: { location: true } },
  roleAssignments: { where: { endsOn: null } },
  entity: { select: { status: true, contactChannels: publicChannels } },
} satisfies Prisma.DesignationInclude;

type SummaryRow = Prisma.DirectoryEntityGetPayload<{
  include: typeof summaryInclude;
}>;
type DesignationRow = Prisma.DesignationGetPayload<{
  include: typeof designationInclude;
}>;
type LocationRow = Prisma.LocationGetPayload<object>;
type CategoryRow = Prisma.CategoryGetPayload<object>;
type ChannelRow = Prisma.ContactChannelGetPayload<object>;

/** Drops null and undefined: the API leaves missing fields out. */
export function compact<T extends object>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== null && v !== undefined),
  ) as {
    [K in keyof T]: Exclude<T[K], null>;
  };
}

/** Calendar date in India, where every review and verification date is set. */
export function indiaDate(date: Date | null | undefined): string | undefined {
  return date
    ? new Date(date.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10)
    : undefined;
}

export function freshness(
  row: {
    lastVerifiedAt: Date | null;
    nextReviewAt: Date | null;
    source: { name: string; url: string | null } | null;
  },
  now = new Date(),
) {
  const overdueDays = row.nextReviewAt
    ? (now.getTime() - row.nextReviewAt.getTime()) / DAY_MS
    : 0;
  const state =
    !row.lastVerifiedAt || !row.nextReviewAt || overdueDays >= 0
      ? overdueDays >= EXPIRED_AFTER_DAYS
        ? 'EXPIRED'
        : 'DUE_FOR_REVIEW'
      : 'FRESH';
  return compact({
    state,
    lastVerifiedAt: indiaDate(row.lastVerifiedAt),
    nextReviewAt: indiaDate(row.nextReviewAt),
    sourceName: row.source?.name,
    sourceUrl: row.source?.url,
  });
}

export const locationRef = (l: LocationRow) =>
  compact({ id: l.id, type: l.type, name: l.name, nameHi: l.nameHi });

export const categoryView = (c: CategoryRow) =>
  compact({
    id: c.id,
    kind: c.kind,
    slug: c.slug,
    name: c.name,
    nameHi: c.nameHi,
    icon: c.icon,
  });

export const channelView = (c: ChannelRow) =>
  compact({
    id: c.id,
    kind: c.kind,
    label: c.label,
    value: c.publicValue ?? '',
    branchId: c.branchId,
    lastConfirmedAt: indiaDate(c.lastConfirmedAt),
  });

export function recordBadges(
  records: SummaryRow['verificationRecords'],
  now = new Date(),
) {
  return records
    .filter((v) => v.verifiedAt && (!v.expiresAt || v.expiresAt > now))
    .map((v) =>
      compact({
        type: v.type,
        scope: v.scope,
        verifiedAt: indiaDate(v.verifiedAt) ?? '',
        expiresAt: indiaDate(v.expiresAt),
      }),
    );
}

export function summaryView(
  row: SummaryRow,
  locale: Locale,
  openNow?: boolean | null,
  now = new Date(),
) {
  const primary =
    row.entityCategories[0]?.category ?? row.emergencyListing?.category;
  return compact({
    id: row.id,
    type: row.type,
    displayName: row.displayName,
    displayNameHi: row.displayNameHi,
    summary: (locale === 'hi' && row.summaryHi) || row.summary,
    category: primary ? categoryView(primary) : undefined,
    location: row.location ? locationRef(row.location) : undefined,
    badges: recordBadges(row.verificationRecords, now),
    freshness: freshness(row, now),
    openNow,
    // A message to a business needs someone who answers for it.
    canRequestContact:
      row.organization?.claimState === 'CLAIMED' &&
      row.organization.organizationMembers.length > 0,
  });
}

export const hoursView = (h: Prisma.AvailabilityGetPayload<object>) =>
  compact({
    branchId: h.branchId,
    dayOfWeek: h.dayOfWeek,
    specialDate: h.specialDate?.toISOString().slice(0, 10),
    opensMinute: h.opensMinute,
    closesMinute: h.closesMinute,
    isClosed: h.isClosed,
    note: h.note,
  });

export function designationView(d: DesignationRow) {
  const holder = d.roleAssignments[0];
  return compact({
    id: d.entityId,
    title: d.title,
    titleHi: d.titleHi,
    currentOfficer: holder?.officerName,
    since: holder?.startsOn.toISOString().slice(0, 10),
    reportsToId: d.reportsToId,
    jurisdiction: d.jurisdiction
      ? locationRef(d.jurisdiction.location)
      : undefined,
    publicChannels:
      d.entity.status === 'PUBLISHED'
        ? d.entity.contactChannels.map(channelView)
        : [],
  });
}
