import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { uuid } from '../common/validation.js';
import { EmergencyClass, OrganizationKind } from '../generated/prisma/enums.js';

const name = z.string().trim().min(2).max(200);
const text = z.string().trim().max(2000);

/** A blank form field means "no value". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    schema.optional(),
  );

export const webAddress = z
  .url({ protocol: /^https?$/, hostname: z.regexes.domain })
  .max(500);

export const channelInput = z.discriminatedUnion('kind', [
  z.object({
    kind: z.enum(['PHONE', 'WHATSAPP']),
    label: optional(z.string().trim().max(80)),
    value: z
      .string()
      .trim()
      .regex(/^\+?[\d\s()-]+$/, 'Use digits only')
      .refine(
        (v) => /^\d{3,15}$/.test(v.replace(/\D/g, '')),
        'Use 3 to 15 digits',
      ),
  }),
  z.object({
    kind: z.literal('EMAIL'),
    label: optional(z.string().trim().max(80)),
    value: z.email().max(200),
  }),
  z.object({
    kind: z.enum(['WEBSITE', 'COMPLAINT_PORTAL']),
    label: optional(z.string().trim().max(80)),
    value: webAddress,
  }),
]);

export const emergencyInput = z.strictObject({
  entityId: uuid,
  categoryId: uuid,
  serviceClass: z.enum(EmergencyClass),
  isNational: z.boolean(),
  is24x7: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

const common = {
  displayName: name,
  displayNameHi: optional(name),
  summary: optional(text),
  summaryHi: optional(text),
  locationId: optional(uuid),
  categoryIds: z.array(uuid).max(10).default([]),
  sourceId: optional(uuid),
  sourceReference: optional(z.string().trim().max(500)),
  publicChannels: z.array(channelInput).max(20).default([]),
};

export const listingInput = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('ORGANIZATION'),
    ...common,
    details: z.strictObject({
      kind: z.enum(OrganizationKind).default('BUSINESS'),
      website: optional(webAddress),
      isAppointmentOnly: z.boolean().default(false),
    }),
  }),
  z.strictObject({
    type: z.literal('DEPARTMENT'),
    ...common,
    details: z.strictObject({
      abbreviation: optional(z.string().trim().max(30)),
      officeAddress: optional(z.string().trim().max(500)),
      complaintProcedure: optional(text),
      complaintProcedureHi: optional(text),
    }),
  }),
  z.strictObject({
    type: z.literal('DESIGNATION'),
    ...common,
    details: z.strictObject({ departmentId: uuid }),
  }),
  z.strictObject({
    type: z.literal('HELPLINE'),
    ...common,
    details: z.strictObject({}),
  }),
]);

const minute = z.number().int().min(0);
const paise = z.number().int().min(0).max(1_000_000_000).optional();

/** What a business offers, where and when. Each list replaces the old one. */
export const businessInput = z.strictObject({
  branches: z
    .array(
      z.strictObject({
        id: uuid.optional(),
        name,
        locationId: uuid,
        addressLine: optional(z.string().trim().max(500)),
      }),
    )
    .max(50),
  services: z
    .array(
      z
        .strictObject({
          id: uuid.optional(),
          name,
          nameHi: optional(name),
          priceMinPaise: paise,
          priceMaxPaise: paise,
          isActive: z.boolean().default(true),
        })
        .refine(
          (s) =>
            s.priceMaxPaise === undefined ||
            s.priceMaxPaise >= (s.priceMinPaise ?? 0),
          { path: ['priceMaxPaise'], message: 'Lower than the lowest price' },
        ),
    )
    .max(100),
  /** A closing time after midnight is more than 1440 minutes. */
  hours: z
    .array(
      z
        .strictObject({
          dayOfWeek: z.number().int().min(0).max(6),
          opensMinute: minute.max(1439),
          closesMinute: minute.max(2880),
        })
        .refine((h) => h.closesMinute > h.opensMinute, {
          path: ['closesMinute'],
          message: 'Must be after the opening time',
        }),
    )
    .max(21),
});
export type BusinessInput = z.infer<typeof businessInput>;

export const responsibilityInput = z.strictObject({
  departmentId: uuid,
  designationId: optional(uuid),
  /** The area this duty covers. */
  locationId: uuid,
  categoryId: uuid,
  title: name,
  titleHi: optional(name),
  procedure: optional(text),
  procedureHi: optional(text),
  complaintUrl: optional(webAddress),
  sourceId: uuid,
  sourceReference: z.string().trim().min(3).max(500),
  escalation: z
    .array(
      z.strictObject({
        designationId: uuid,
        afterDays: z.number().int().min(0).max(365).optional(),
        note: optional(z.string().trim().max(300)),
      }),
    )
    .max(10)
    .default([]),
});

export const officerInput = z.strictObject({
  officerName: optional(z.string().trim().min(2).max(120)),
  startsOn: z.iso.date(),
  sourceId: uuid,
  sourceReference: optional(z.string().trim().max(500)),
});

export type ResponsibilityInput = z.infer<typeof responsibilityInput>;
export type ListingInput = z.infer<typeof listingInput>;
export type ChannelInput = z.infer<typeof channelInput>;

/** Readable part of the name plus a random ending, so two shops may share a name. */
export function newSlug(displayName: string): string {
  const readable = displayName
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return [readable, randomBytes(4).toString('hex')].filter(Boolean).join('-');
}
