import { z } from 'zod';
import { LocationType, OrganizationKind } from '../generated/prisma/enums.js';
import { channelInput, webAddress } from './listing-input.js';

/** The scraper's hand-over format, version 1. Its own schema is stricter about provenance. */
const payload = z.object({
  recordType: z.enum([
    'LOCATION',
    'DESIGNATION',
    'ORGANIZATION',
    'HELPLINE',
    'SERVICE',
  ]),
  key: z.string().trim().min(1).max(300),
  name: z.string().trim().max(200),
  contactPoints: z
    .array(
      z.object({
        kind: z.string(),
        value: z.string().max(500),
        label: z.string().max(200),
      }),
    )
    .max(50),
  flags: z.array(z.string().max(100)).max(30),
  details: z.record(z.string(), z.unknown()),
  suggested: z.record(z.string(), z.unknown()),
  provenance: z.looseObject({
    sourceUrl: webAddress,
    collectedAt: z.iso.datetime(),
  }),
});

export const importFile = z.object({
  formatVersion: z.literal(1),
  source: z.object({
    key: z.string().trim().min(1).max(100),
    name: z.string().trim().min(2).max(200),
    kind: z
      .string()
      .trim()
      .regex(/^[A-Z][A-Z_]{1,40}$/),
    url: webAddress,
    permittedUse: z.string().trim().min(1).max(1000),
    reviewIntervalDays: z.number().int().min(1).max(730),
  }),
  import: z.object({
    fileName: z.string().max(200),
    recordType: payload.shape.recordType,
    publishAllowed: z.boolean(),
  }),
  rows: z
    .array(
      z.object({
        rowNumber: z.number().int().min(1),
        errors: z.array(z.string()),
        payload,
      }),
    )
    .min(1)
    .max(20_000),
});

export type ImportFile = z.infer<typeof importFile>;
export type ImportPayload = z.infer<typeof payload>;

export const placeDetails = z.object({
  type: z.enum(LocationType),
  lgdCode: z.string().nullable(),
  parent: z.object({ key: z.string() }).nullable(),
});

const suggested = z.object({
  category: z.string().nullish(),
  department: z.string().trim().min(2).max(200).nullish(),
  serviceClass: z.enum(['OFFICIAL', 'COMMERCIAL']).nullish(),
  organizationKind: z.enum(OrganizationKind).nullish(),
});

export const suggestionsOf = (p: ImportPayload) =>
  suggested.safeParse(p.suggested).data ?? {};

export const addressOf = (p: ImportPayload): string | undefined => {
  const parts = [
    p.details.address ?? p.details.officeAddress,
    p.details.pincode,
  ];
  return (
    parts
      .filter((v) => typeof v === 'string' && v.trim())
      .join(', ')
      .slice(0, 500) || undefined
  );
};

/** Contact points that pass the same checks as a form entry. */
export const channelsOf = (p: ImportPayload) =>
  p.contactPoints.map((c) =>
    channelInput.safeParse({ ...c, label: c.label.slice(0, 80) }),
  );

/** Problems beyond the ones the scraper wrote. A row with any is never applied. */
export function rowErrors(
  row: ImportFile['rows'][number],
  recordType: string,
): string[] {
  const errors = [...row.errors];
  if (row.payload.recordType !== recordType)
    errors.push('The record type differs from the rest of the file');
  if (row.payload.name.length < 2) errors.push('The name is missing');
  if (
    recordType === 'LOCATION' &&
    !placeDetails.safeParse(row.payload.details).success
  )
    errors.push('The place details are not valid');
  channelsOf(row.payload).forEach((c, i) => {
    if (!c.success)
      errors.push(`Contact ${i + 1}: ${c.error.issues[0]!.message}`);
  });
  if (
    recordType === 'HELPLINE' &&
    !row.payload.contactPoints.some((c) => c.kind === 'PHONE')
  )
    errors.push('A helpline needs a phone number');
  return errors;
}

/** The scraper's category guesses in this directory's terms. The reviewer sees and can change the result. */
export const EMERGENCY_CATEGORY: Record<string, string> = {
  police: 'emergency-number',
  ambulance: 'ambulance',
  women: 'women-helpline',
  child: 'child-helpline',
  'public-grievance': 'public-grievance',
  fire: 'fire',
  disaster: 'disaster',
  'gas-leak': 'gas-leak',
  health: 'health-helpline',
  'mental-health': 'mental-health',
};
export const BUSINESS_CATEGORY: Record<string, string> = {
  hospital: 'health',
  'medical-college': 'health',
  university: 'education',
  municipality: 'municipal-office',
  electricity: 'electricity-office',
  'post-office': 'post-office',
  'police-station': 'police-station',
};
