import {
  categoryView,
  compact,
  freshness,
  hoursView,
  indiaDate,
  locationRef,
  recordBadges,
} from '../discovery/entity-view.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  type FieldVisibility,
  ProfileFieldKey,
} from '../generated/prisma/enums.js';

export const profileInclude = {
  location: true,
  source: true,
  verificationRecords: { where: { status: 'VERIFIED' } },
  services: { where: { isActive: true }, orderBy: { name: 'asc' } },
  availabilities: { orderBy: [{ dayOfWeek: 'asc' }, { opensMinute: 'asc' }] },
  profile: {
    include: {
      user: true,
      profileFields: true,
      profileSkills: { include: { skill: { include: { category: true } } } },
      profileServiceAreas: { include: { location: true } },
    },
  },
} satisfies Prisma.DirectoryEntityInclude;
export type ProfileRow = Prisma.DirectoryEntityGetPayload<{
  include: typeof profileInclude;
}>;

/** What a viewer is to this person. A stranger is any other signed-in account. */
export type Closeness = 'STRANGER' | 'CONNECTION' | 'OWNER';

const SEES: Record<Closeness, FieldVisibility[]> = {
  STRANGER: ['DISCOVERABLE'],
  CONNECTION: ['DISCOVERABLE', 'CONNECTIONS'],
  OWNER: ['DISCOVERABLE', 'CONNECTIONS', 'PRIVATE'],
};

/** A field without a setting is private. Every reader of a profile goes through here. */
export function mayRead(row: ProfileRow, closeness: Closeness) {
  const settings = new Map(
    row.profile!.profileFields.map((f) => [f.fieldKey, f.visibility]),
  );
  return (field: ProfileFieldKey) =>
    SEES[closeness].includes(settings.get(field) ?? 'PRIVATE');
}

/** The part of a profile that this viewer may read. Hidden fields are left out, not emptied. */
export function permittedFields(row: ProfileRow, closeness: Closeness) {
  const p = row.profile!;
  const can = mayRead(row, closeness);
  const work = can('PROFESSION');
  const price = can('PRICING');
  const skills = can('SKILLS')
    ? p.profileSkills
        .map((s) => s.skill)
        .filter((s) => s.isActive)
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];
  return {
    summary: work ? p.about : null,
    location: can('LOCATION') ? row.location : null,
    areas: can('LOCATION')
      ? p.profileServiceAreas.map((a) => a.location)
      : ([] as NonNullable<ProfileRow['location']>[]),
    skills,
    categories: [
      ...new Map(
        skills.flatMap((s) =>
          s.category ? [[s.category.id, s.category]] : [],
        ),
      ).values(),
    ],
    services: work
      ? row.services.map((s) =>
          compact({
            id: s.id,
            name: s.name,
            nameHi: s.nameHi,
            ...(price
              ? {
                  priceMinPaise: s.priceMinPaise,
                  priceMaxPaise: s.priceMaxPaise,
                }
              : {}),
          }),
        )
      : [],
    hours: can('AVAILABILITY') ? row.availabilities.map(hoursView) : [],
    profile: compact({
      headline: work ? p.headline : null,
      profession: work ? p.profession : null,
      qualifications: can('QUALIFICATIONS')
        ? (p.qualifications as string[] | null)
        : null,
      experienceYears: can('EXPERIENCE') ? p.experienceYears : null,
      languages:
        can('LANGUAGES') && p.languageCodes.length ? p.languageCodes : null,
      serviceMode: can('AVAILABILITY') ? p.serviceMode : null,
      priceMinPaise: price ? p.priceMinPaise : null,
      priceMaxPaise: price ? p.priceMaxPaise : null,
      priceUnit: price ? p.priceUnit : null,
    }),
  };
}

export const skillView = (s: Prisma.SkillGetPayload<object>) =>
  compact({
    id: s.id,
    slug: s.slug,
    name: s.name,
    nameHi: s.nameHi,
    categoryId: s.categoryId,
  });

/** What was checked, never more: a confirmed number says nothing about who the person is. */
export function personBadges(row: {
  verificationRecords: ProfileRow['verificationRecords'];
  profile: { user: { phoneVerifiedAt: Date | null } } | null;
}) {
  const phone = row.profile?.user.phoneVerifiedAt;
  return [
    ...(phone
      ? [
          {
            type: 'PHONE' as const,
            scope: 'Phone number',
            verifiedAt: indiaDate(phone) ?? '',
          },
        ]
      : []),
    ...recordBadges(row.verificationRecords),
  ];
}

export function profileDetailBody(row: ProfileRow, closeness: Closeness) {
  const { areas, skills, ...permitted } = permittedFields(row, closeness);
  return compact({
    summary: permitted.summary,
    location: permitted.location ? locationRef(permitted.location) : undefined,
    categories: permitted.categories.map(categoryView),
    services: permitted.services,
    hours: permitted.hours,
    profile: {
      ...permitted.profile,
      ...(skills.length ? { skills: skills.map(skillView) } : {}),
      ...(areas.length ? { serviceAreas: areas.map(locationRef) } : {}),
    },
  });
}

export function profileDetail(
  row: ProfileRow,
  closeness: Exclude<Closeness, 'OWNER'>,
  extra: {
    openNow?: boolean | null;
    canRequestContact: boolean;
    acceptedPurposes: string[];
  },
) {
  const body = profileDetailBody(row, closeness);
  return compact({
    id: row.id,
    type: row.type,
    displayName: row.displayName,
    ...body,
    badges: personBadges(row),
    freshness: freshness(row),
    publicChannels: [],
    openNow: body.hours.length ? extra.openNow : undefined,
    canRequestContact: extra.canRequestContact,
    acceptedPurposes: extra.canRequestContact
      ? extra.acceptedPurposes
      : undefined,
  });
}

export function profileSummary(
  row: ProfileRow,
  extra: { openNow?: boolean | null; canRequestContact: boolean },
) {
  const f = permittedFields(row, 'STRANGER');
  const place = f.location ?? f.areas[0];
  return compact({
    id: row.id,
    type: row.type,
    displayName: row.displayName,
    summary: f.profile.headline ?? f.profile.profession,
    category: f.categories[0] ? categoryView(f.categories[0]) : undefined,
    location: place ? locationRef(place) : undefined,
    badges: personBadges(row),
    freshness: freshness(row),
    openNow: f.hours.length ? extra.openNow : undefined,
    canRequestContact: extra.canRequestContact,
  });
}

export const FIELD_KEYS = Object.values(ProfileFieldKey);
