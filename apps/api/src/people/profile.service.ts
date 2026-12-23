import { randomInt } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import {
  ConsentService,
  endConsents,
  grant,
  hideProfiles,
} from '../account/consent.service.js';
import { DAY_MS } from '../account/limits.js';
import { requireAdult, type UserContext } from '../account/user-context.js';
import { channelInput } from '../admin/listing-input.js';
import { maskPhone } from '../admin/private-values.js';
import { decryptField, encryptField } from '../admin/secrets.js';
import { channelHash } from '../common/channel.js';
import type { Locale } from '../common/locale.js';
import { badField, notFound, Problem } from '../common/problem.js';
import { CONFIG, type AppEnv } from '../config.js';
import { DirectoryService } from '../discovery/directory.service.js';
import { compact, locationRef } from '../discovery/entity-view.js';
import { Prisma } from '../generated/prisma/client.js';
import type { ProfileType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { enqueueEntityChanged } from '../search/indexer.js';
import { PeopleViewService } from './people.service.js';
import {
  OPEN_PURPOSES,
  PERSON_AREAS,
  PROFESSIONAL_ONLY,
  type ProfileUpdate,
  refuseContactDetails,
  type visibilityUpdate,
} from './profile-input.js';
import {
  type Closeness,
  FIELD_KEYS,
  personBadges,
  profileDetail,
  profileDetailBody,
  profileInclude,
  type ProfileRow,
} from './profile-view.js';

type Db = Prisma.TransactionClient;

/** After this the profile shows as due, and the person is asked if it is still right. */
const REVIEW_MS = 180 * DAY_MS;
const MAX_METHODS = 5;
const ID_LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ';

export const contactMethodInput = channelInput.refine(
  (c) => ['PHONE', 'WHATSAPP', 'EMAIL'].includes(c.kind),
  { path: ['kind'], message: 'Use a phone, WhatsApp or email' },
);
type MethodInput = z.infer<typeof contactMethodInput>;

/** A person's own profiles. Everything starts hidden. */
@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly people: PeopleViewService,
    private readonly consents: ConsentService,
    private readonly directory: DirectoryService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  async mine(user: UserContext) {
    const rows = await this.prisma.directoryEntity.findMany({
      where: { profile: { userId: user.id } },
      include: profileInclude,
      orderBy: { createdAt: 'asc' },
    });
    return { items: await Promise.all(rows.map((r) => this.ownView(r))) };
  }

  async save(user: UserContext, type: ProfileType, input: ProfileUpdate) {
    const { services = [], qualifications = [], ...texts } = input;
    refuseContactDetails({
      displayName: texts.displayName,
      headline: texts.headline,
      profession: texts.profession,
      about: texts.about,
      priceUnit: texts.priceUnit,
      ...Object.fromEntries(
        qualifications.map((q, i) => [`qualifications.${i}`, q]),
      ),
      ...Object.fromEntries(
        services.flatMap((s, i) => [
          [`services.${i}.name`, s.name],
          [`services.${i}.nameHi`, s.nameHi],
        ]),
      ),
    });
    if (type === 'PERSONAL')
      for (const field of PROFESSIONAL_ONLY)
        if (input[field] !== undefined)
          throw badField(field, 'Only a professional profile has this');

    await this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      await this.checkReferences(db, input);
      const existing = await db.profile.findUnique({
        where: { userId_type: { userId: user.id, type } },
      });
      const id =
        existing?.entityId ?? (await this.create(db, user, type, input));
      const lowest = input.priceMinPaise ?? existing?.priceMinPaise;
      const highest = input.priceMaxPaise ?? existing?.priceMaxPaise;
      if (
        input.priceMinPaise !== null &&
        input.priceMaxPaise !== null &&
        (highest ?? Infinity) < (lowest ?? 0)
      )
        throw badField('priceMaxPaise', 'Lower than the lowest price');
      await this.write(db, id, input);
    });
    return this.one(user, type);
  }

  async setVisibility(
    user: UserContext,
    input: z.infer<typeof visibilityUpdate>,
    locale: Locale,
  ) {
    const opens =
      input.isDiscoverable ||
      input.fields.some((f) => f.visibility !== 'PRIVATE');
    if (opens) requireAdult(user);
    await this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      const profile = await db.profile.findUnique({
        where: { userId_type: { userId: user.id, type: input.type } },
        include: { entity: true, profileFields: true },
      });
      if (!profile) throw notFound();
      const { entityId: profileId, entity } = profile;
      if (opens && !['DRAFT', 'PUBLISHED'].includes(entity.status))
        throw new Problem(
          409,
          'PROFILE_SUSPENDED',
          'This profile is under review. Contact support.',
        );
      // Hiding something never needs a fresh reading of the notice.
      const notice = opens
        ? await this.consents.noticeId(db, input.policyVersion, locale)
        : '';

      const current = new Map(
        profile.profileFields.map((f) => [f.fieldKey, f]),
      );
      const wanted = new Map(input.fields.map((f) => [f.field, f.visibility]));
      for (const [field, visibility] of wanted) {
        const before = current.get(field);
        if ((before?.visibility ?? 'PRIVATE') === visibility) continue;
        const consentRecordId =
          visibility === 'PRIVATE'
            ? null
            : await grant(
                db,
                user.id,
                'FIELD_VISIBILITY',
                { profileId, field, visibility },
                notice,
              );
        await db.profileField.upsert({
          where: { profileId_fieldKey: { profileId, fieldKey: field } },
          create: { profileId, fieldKey: field, visibility, consentRecordId },
          update: { visibility, consentRecordId },
        });
        if (before?.consentRecordId)
          await endConsents(db, [before.consentRecordId]);
      }

      const name =
        wanted.get('DISPLAY_NAME') ?? current.get('DISPLAY_NAME')?.visibility;
      if (input.isDiscoverable && name !== 'DISCOVERABLE')
        throw badField('fields', 'People need to see your name to find you');
      if (input.isDiscoverable && !entity.isDiscoverable) {
        await grant(db, user.id, 'DISCOVERABILITY', { profileId }, notice);
        await db.directoryEntity.update({
          where: { id: profileId },
          data: {
            isDiscoverable: true,
            status: 'PUBLISHED',
            publishedAt: entity.publishedAt ?? new Date(),
            version: { increment: 1 },
          },
        });
      }
      if (!input.isDiscoverable && entity.isDiscoverable)
        await hideProfiles(db, user.id, profileId);
      await db.profile.update({
        where: { entityId: profileId },
        data: {
          acceptsRequests: input.acceptsRequests,
          acceptedPurposes: input.acceptedPurposes,
        },
      });
      await enqueueEntityChanged(db, profileId);
    });
    return this.one(user, input.type);
  }

  /** Built by the same code that answers a real viewer. */
  async preview(
    user: UserContext,
    type: ProfileType,
    as: Exclude<Closeness, 'OWNER'>,
  ) {
    const row = await this.row(user, type);
    return profileDetail(row, as, {
      openNow: (await this.directory.openStates([row.id])).get(row.id),
      canRequestContact: as === 'STRANGER' && row.profile!.acceptsRequests,
      acceptedPurposes: await this.people.acceptedPurposes(row),
    });
  }

  // ---------- Private ways to be reached ----------

  async methods(user: UserContext) {
    return {
      items: (await this.methodRows(this.prisma, user)).map((m) =>
        methodView(m, this.config.FIELD_ENCRYPTION_KEY),
      ),
    };
  }

  async addMethod(user: UserContext, input: MethodInput) {
    return this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      const { phoneHash, phoneVerifiedAt } = await db.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      const profile = await db.profile.findFirst({
        where: { userId: user.id },
        orderBy: { type: 'asc' },
      });
      if (!profile) throw profileRequired();
      const rows = await this.methodRows(db, user);
      if (rows.length >= MAX_METHODS)
        throw new Problem(
          409,
          'TOO_MANY',
          `You can keep ${MAX_METHODS} contact details`,
        );
      const hash = this.hash(input.value);
      if (
        rows.some(
          (r) =>
            r.kind === input.kind &&
            this.hash(this.reveal(r.valueCiphertext!)) === hash,
        )
      )
        throw new Problem(409, 'DUPLICATE', 'You already added this');
      const row = await db.contactChannel.create({
        data: {
          entityId: profile.entityId,
          entityType: 'PROFILE',
          kind: input.kind,
          label: input.label,
          visibility: 'PERMISSIONED',
          valueCiphertext: encryptField(
            input.value,
            this.config.FIELD_ENCRYPTION_KEY,
          ),
          // Only the sign-in number is proven to be theirs.
          lastConfirmedAt:
            input.kind === 'PHONE' && hash === phoneHash
              ? phoneVerifiedAt
              : null,
        },
      });
      return methodView(row, this.config.FIELD_ENCRYPTION_KEY);
    });
  }

  /** Everyone it was shared with loses it, and the consent behind each sharing ends. */
  async removeMethod(user: UserContext, id: string) {
    await this.prisma.$transaction(async (db) => {
      const row = await db.contactChannel.findFirst({
        where: { id, entity: { profile: { userId: user.id } } },
        include: { contactPermissions: true },
      });
      if (!row) throw notFound();
      await endConsents(
        db,
        row.contactPermissions.map((p) => p.consentRecordId),
      );
      await db.contactChannel.delete({ where: { id } });
    });
  }

  private methodRows(db: Db, user: UserContext) {
    return db.contactChannel.findMany({
      where: { entity: { profile: { userId: user.id } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  private hash = (value: string) =>
    channelHash(value, this.config.CHANNEL_HASH_KEY);
  private reveal = (data: Uint8Array) =>
    decryptField(data, this.config.FIELD_ENCRYPTION_KEY);

  // ---------- Saving ----------

  private async create(
    db: Db,
    user: UserContext,
    type: ProfileType,
    { displayName }: ProfileUpdate,
  ): Promise<string> {
    if (!displayName) throw badField('displayName', 'Write a name');
    const { id } = await db.directoryEntity.create({
      data: {
        type: 'PROFILE',
        displayName,
        directoryIdentifier: { create: { code: directoryId() } },
        profile: {
          create: {
            userId: user.id,
            type,
            acceptedPurposes: [...OPEN_PURPOSES],
          },
        },
      },
    });
    return id;
  }

  private async write(db: Db, id: string, input: ProfileUpdate) {
    const now = new Date();
    await db.directoryEntity.update({
      where: { id },
      data: {
        displayName: input.displayName,
        locationId: input.locationId,
        lastVerifiedAt: now,
        nextReviewAt: new Date(now.getTime() + REVIEW_MS),
        version: { increment: 1 },
      },
    });
    await db.profile.update({
      where: { entityId: id },
      data: {
        headline: blank(input.headline),
        profession: blank(input.profession),
        about: blank(input.about),
        qualifications: input.qualifications,
        experienceYears: input.experienceYears,
        languageCodes: input.languages && unique(input.languages),
        serviceMode: input.serviceMode,
        priceMinPaise: input.priceMinPaise,
        priceMaxPaise: input.priceMaxPaise,
        priceUnit: blank(input.priceUnit),
      },
    });
    if (input.skillIds) {
      await db.profileSkill.deleteMany({ where: { profileId: id } });
      await db.profileSkill.createMany({
        data: unique(input.skillIds).map((skillId) => ({
          profileId: id,
          skillId,
        })),
      });
    }
    if (input.serviceAreaIds) {
      await db.profileServiceArea.deleteMany({ where: { profileId: id } });
      await db.profileServiceArea.createMany({
        data: unique(input.serviceAreaIds).map((locationId) => ({
          profileId: id,
          locationId,
        })),
      });
    }
    if (input.services) {
      await db.service.deleteMany({ where: { entityId: id } });
      await db.service.createMany({
        data: input.services.map(({ id: _old, ...s }) => ({
          ...s,
          entityId: id,
        })),
      });
    }
    if (input.hours) {
      await db.availability.deleteMany({ where: { entityId: id } });
      await db.availability.createMany({
        data: input.hours.map((h) => ({ ...h, entityId: id })),
      });
    }
    await enqueueEntityChanged(db, id);
  }

  private async checkReferences(db: Db, input: ProfileUpdate) {
    const skillIds = unique(input.skillIds ?? []);
    if (
      (await db.skill.count({
        where: { id: { in: skillIds }, isActive: true },
      })) !== skillIds.length
    )
      throw badField('skillIds', 'Unknown skill');
    for (const [field, ids] of [
      ['locationId', input.locationId ? [input.locationId] : []],
      ['serviceAreaIds', unique(input.serviceAreaIds ?? [])],
    ] as const)
      if (
        (await db.location.count({
          where: { id: { in: ids }, type: { in: PERSON_AREAS } },
        })) !== ids.length
      )
        throw badField(field, 'Choose a ward, town, tehsil or district');
  }

  // ---------- Reading ----------

  private async row(user: UserContext, type: ProfileType): Promise<ProfileRow> {
    const row = await this.prisma.directoryEntity.findFirst({
      where: { profile: { userId: user.id, type } },
      include: profileInclude,
    });
    if (!row) throw notFound();
    return row;
  }

  private async one(user: UserContext, type: ProfileType) {
    return this.ownView(await this.row(user, type));
  }

  private async ownView(row: ProfileRow) {
    const p = row.profile!;
    const { profile, summary, location, services, hours } = profileDetailBody(
      row,
      'OWNER',
    );
    const { serviceAreas: _areas, ...details } = profile;
    const settings = new Map(
      p.profileFields.map((f) => [f.fieldKey, f.visibility]),
    );
    return compact({
      id: row.id,
      type: p.type,
      status: row.status,
      displayName: row.displayName,
      isDiscoverable: row.isDiscoverable,
      about: summary,
      location,
      details,
      services,
      hours,
      fieldVisibility: FIELD_KEYS.map((field) => ({
        field,
        visibility: settings.get(field) ?? 'PRIVATE',
      })),
      acceptsRequests: p.acceptsRequests,
      acceptedPurposes: await this.people.acceptedPurposes(row),
      serviceAreas: p.profileServiceAreas.map((a) => locationRef(a.location)),
      badges: personBadges(row),
      completeness: completeness(row),
    });
  }
}

export const profileRequired = () =>
  new Problem(
    409,
    'PROFILE_REQUIRED',
    'Add your name first, so people know who is asking',
  );

export function methodView(
  m: Prisma.ContactChannelGetPayload<object>,
  key: string,
) {
  return compact({
    id: m.id,
    kind: m.kind,
    label: m.label,
    maskedValue: maskValue(decryptField(m.valueCiphertext!, key)),
    verifiedAt: m.lastConfirmedAt?.toISOString(),
  });
}

/** Enough for the owner to tell two details apart. */
export function maskValue(value: string): string {
  const at = value.indexOf('@');
  return at < 0 ? maskPhone(value) : `${value[0]}•••••${value.slice(at)}`;
}

function completeness(row: ProfileRow): number {
  const p = row.profile!;
  const parts = [
    p.headline ?? p.profession,
    p.about,
    p.profileSkills.length,
    p.languageCodes.length,
    row.locationId ?? p.profileServiceAreas.length,
  ];
  return Math.round(
    ((1 + parts.filter(Boolean).length) / (1 + parts.length)) * 100,
  );
}

const blank = (text: string | undefined) => (text === '' ? null : text);
const unique = <T>(items: T[]) => [...new Set(items)];

/** DIR-XXXX-XXXX, random, without letters that look alike. */
function directoryId(): string {
  const four = () =>
    Array.from(
      { length: 4 },
      () => ID_LETTERS[randomInt(ID_LETTERS.length)],
    ).join('');
  return `DIR-${four()}-${four()}`;
}
