import { z } from 'zod';
import { businessInput } from '../admin/listing-input.js';
import { Problem } from '../common/problem.js';
import { hasContactPattern, hasLink } from '../common/text.js';
import { uuid } from '../common/validation.js';
import {
  FieldVisibility,
  type LocationType,
  ProfileFieldKey,
  ProfileType,
  RequestPurpose,
  ServiceMode,
} from '../generated/prisma/enums.js';

/** Ward or larger. A village or street would say too well where someone lives. (PRD SEC-001) */
export const PERSON_AREAS: LocationType[] = [
  'DISTRICT',
  'SUBDISTRICT',
  'CITY',
  'GRAM_PANCHAYAT',
  'WARD',
];

/**
 * Reasons someone may give for asking. Offers to sell need their own consent, and
 * nobody can write as an office until offices have accounts.
 */
export const OPEN_PURPOSES = [
  'HIRE_SERVICE',
  'PROFESSIONAL_ENQUIRY',
  'MENTORSHIP',
  'RECONNECT',
  'COMMUNITY',
] as const satisfies RequestPurpose[];

const line = (max: number) => z.string().trim().max(max);
const paise = z.number().int().min(0).max(1_000_000_000).nullable();
const { services, hours } = businessInput.shape;

/** A field left out stays as it is. An empty text or null clears it. */
export const profileUpdate = z
  .strictObject({
    displayName: line(80).min(2),
    headline: line(120),
    profession: line(80),
    about: line(1000),
    skillIds: z.array(uuid).max(20),
    qualifications: z.array(line(150).min(2)).max(10),
    experienceYears: z.number().int().min(0).max(80).nullable(),
    languages: z.array(z.string().regex(/^[a-z]{2,3}$/)).max(10),
    locationId: uuid.nullable(),
    // The rest belongs to a professional profile.
    serviceAreaIds: z.array(uuid).max(20),
    serviceMode: z.enum(ServiceMode).nullable(),
    priceMinPaise: paise,
    priceMaxPaise: paise,
    priceUnit: line(30),
    services: services.max(20),
    hours,
  })
  .partial();
export type ProfileUpdate = z.infer<typeof profileUpdate>;

export const PROFESSIONAL_ONLY = [
  'serviceAreaIds',
  'serviceMode',
  'priceMinPaise',
  'priceMaxPaise',
  'priceUnit',
  'services',
  'hours',
] as const satisfies (keyof ProfileUpdate)[];

export const visibilityUpdate = z.object({
  type: z.enum(ProfileType),
  isDiscoverable: z.boolean(),
  fields: z
    .array(
      z.object({
        field: z.enum(ProfileFieldKey),
        visibility: z.enum(FieldVisibility),
      }),
    )
    .max(20),
  acceptsRequests: z.boolean().optional(),
  acceptedPurposes: z.array(z.enum(OPEN_PURPOSES)).optional(),
  policyVersion: z.string().max(50),
});

/** Refuses text that would let people skip the contact request. */
export function refuseContactDetails(
  texts: Record<string, string | undefined>,
): void {
  const found = Object.entries(texts).filter(([, t]) => t !== undefined) as [
    string,
    string,
  ][];
  const numbers = found.filter(([, t]) => hasContactPattern(t));
  if (numbers.length)
    throw new Problem(
      400,
      'CONTACT_DETAIL_IN_TEXT',
      'Remove phone numbers and emails from this text',
      numbers.map(([path]) => ({
        path,
        message: 'Holds a phone number or email',
      })),
    );
  const links = found.filter(([, t]) => hasLink(t));
  if (links.length)
    throw new Problem(
      400,
      'LINK_IN_TEXT',
      'Remove web addresses from this text',
      links.map(([path]) => ({ path, message: 'Holds a web address' })),
    );
}
