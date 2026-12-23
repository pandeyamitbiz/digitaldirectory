import table from '../config/business-categories.json' with { type: 'json' }
import { parseEmail, parsePhone } from './contact.ts'
import { distanceKm, type City, type OverturePlace } from './overture.ts'
import { hasBusinessWord, looksLikePerson } from './people.ts'
import { checkPrivacy } from './privacy.ts'
import type { DraftRecord, ImportFile, Payload } from './types.ts'

/** Apply runs in one database transaction, so files stay small enough to finish over a slow connection. */
export const ROWS_PER_FILE = 300
const REVIEW_DAYS = 90
const DAY_MS = 86_400_000
const ATTRIBUTION_URL = 'https://docs.overturemaps.org/attribution/'

/** Licences that allow storing and showing the data. A place under any other licence is left out. */
const LICENSES: Record<string, string> = {
  'CDLA-Permissive-2.0': 'CDLA Permissive 2.0. Reuse is allowed. Make the licence text available with the data: https://cdla.dev/permissive-2-0/',
  'Apache-2.0': 'Apache License 2.0. Reuse is allowed. Keep the licence text and notices, and say the data was changed: https://www.apache.org/licenses/LICENSE-2.0',
  'CC0-1.0': 'CC0 1.0, public domain: https://creativecommons.org/publicdomain/zero/1.0/',
}
const CREDIT: Record<string, string> = { Foursquare: 'Copyright 2024 Foursquare Labs, Inc. All rights reserved.', meta: 'Data from Meta.', Microsoft: 'Data from Microsoft.' }

const CATEGORY = new Map(Object.entries(table.categories).flatMap(([slug, types]) => types.map((t) => [t, slug] as const)))
const LEFT_OUT = new Map(Object.entries(table.leftOut).flatMap(([reason, types]) => types.map((t) => [t, reason] as const)))
const HOSPITAL = new Set(['hospital'])

export interface Business { place: OverturePlace; record: DraftRecord; dataset: string; license: string }
export interface CityResult {
  city: City
  found: number
  businesses: Business[]
  leftOut: Map<string, number>
  removed: Map<string, number>
  unknownTypes: Map<string, number>
}

const letters = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '')
const count = (m: Map<string, number>, key: string): void => void m.set(key, (m.get(key) ?? 0) + 1)

/** Turns decorative letters such as "𝐕𝐄𝐄𝐑" into plain ones and drops emoji, so names can be searched. */
export function cleanName(name: string): string {
  return name.normalize('NFKC').replace(/[\p{Extended_Pictographic}\p{Co}\u200b-\u200f\ufe0f\ufeff]/gu, '').replace(/\s+/g, ' ').replace(/^[\s\p{Pd}|,.*]+|[\s\p{Pd}|,*]+$/gu, '').trim()
}

const FREE_MAIL = /@(gmail|googlemail|yahoo|ymail|rediff|rediffmail|hotmail|outlook|live|msn|icloud|me|aol|proton|protonmail|zoho|mail)\./i
const OFFICE_MAILBOX = /^(info|contact|support|help|helpdesk|care|customercare|sales|enquiry|inquiry|enquiries|admission|admissions|office|mail|email|admin|hr|booking|bookings|reservation|reservations|service|services|hello|principal|registrar|marketing|feedback|reception)\d*$/i

/** Only shared office mailboxes on the business's own domain. Anything else may belong to one person. */
export function officeEmail(text: string): string | null {
  const email = parseEmail(text)
  return email && !FREE_MAIL.test(email.value) && OFFICE_MAILBOX.test(email.value.split('@')[0]!) ? email.value : null
}

const NOT_A_WEBSITE = /(^|\.)(google\.\w+(\.\w+)?|goo\.gl|g\.page|business\.site|facebook\.com|fb\.com|fb\.me|instagram\.com|wa\.me|whatsapp\.com|youtube\.com|youtu\.be|twitter\.com|x\.com|t\.me|linkedin\.com|linktr\.ee|bit\.ly)$/i

/** The business's own site, without tracking. Social profiles and Google links are not websites. */
export function ownWebsite(text: string): string | null {
  let url: URL
  try { url = new URL(text.trim()) } catch { return null }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.') || NOT_A_WEBSITE.test(url.hostname)) return null
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid|mibextid)/i.test(key)) url.searchParams.delete(key)
  url.hash = ''
  return url.href.length <= 500 ? url.href : null
}

export function selectBusinesses(city: City, places: OverturePlace[], minConfidence: number): CityResult {
  const result: CityResult = { city, found: places.length, businesses: [], leftOut: new Map(), removed: new Map(), unknownTypes: new Map() }
  const aliases = city.aliases.map(letters)
  for (const place of places) {
    const name = cleanName(place.name ?? '')
    const reason = reasonToLeaveOut(place, name, aliases, minConfidence)
    if (reason) {
      count(result.leftOut, reason)
      if (reason === UNKNOWN_TYPE) count(result.unknownTypes, place.category!)
      continue
    }
    const main = place.sources.find((s) => s.property === '')!
    result.businesses.push({ place, record: toRecord(place, name, result.removed), dataset: main.dataset, license: main.license! })
  }
  result.businesses = dropRepeats(result)
  flagSharedPhones(result.businesses)
  return result
}

/** Public places that the dataset files under a business type. */
const PUBLIC_PLACE = /post office|\bpolice\b|\bthana\b|\bkotwali\b|\b(district|sessions?|civil|high|family) court\b|nagar (palika|nigam|panchayat)|collectorate|bus (stand|stop|station|depot)|railway|\bjn\.?$|\bbridge\b|\bmasjid\b|\bmosque\b|\btemple\b|\bgurudwara\b|(?<!chitra )\bmandir\b|डाकघर|थाना|मंदिर|मस्जिद/i
const UNKNOWN_TYPE = 'Type not in our list yet'

function reasonToLeaveOut(p: OverturePlace, name: string, aliases: string[], minConfidence: number): string | null {
  if (!p.sources.some((s) => s.property === '') || p.sources.some((s) => !s.license || !LICENSES[s.license])) return 'Licence does not clearly allow reuse'
  if (/closed/.test(p.operatingStatus ?? '')) return 'Closed'
  if ((p.confidence ?? 0) < minConfidence) return `Probably does not exist (confidence below ${minConfidence})`
  if (p.locality && !aliases.some((a) => letters(p.locality!).includes(a))) return 'Address names another town'
  if (letters(name).length < 3) return 'No usable name'
  if (!p.category) return 'No business type given'
  const excluded = LEFT_OUT.get(p.category)
  if (excluded) return excluded
  if (looksLikePerson(name)) return 'Looks like a private person'
  if (!CATEGORY.has(p.category)) return UNKNOWN_TYPE
  if (CATEGORY.get(p.category) !== 'school-college' && PUBLIC_PLACE.test(name)) return 'Name shows a public place, not a business'
  if (!hasBusinessWord(name) && !p.phones.length && !p.websites.length) return 'Nothing shows it is a business: no telling name, phone or website'
  if (checkPrivacy({ recordType: 'ORGANIZATION', key: p.id, name, contactPoints: [], flags: [], details: {}, suggested: {} }, { personTitles: false }).length) return 'Phone number or email in the name'
  return null
}

function toRecord(p: OverturePlace, name: string, removed: Map<string, number>): DraftRecord {
  const category = CATEGORY.get(p.category!)!
  const rec: DraftRecord = {
    recordType: 'ORGANIZATION',
    key: `overture:${p.id}`,
    name: name.slice(0, 200),
    contactPoints: [],
    flags: [],
    errors: [],
    details: { overtureCategory: p.category, confidence: Math.round((p.confidence ?? 0) * 100) / 100, latitude: p.latitude, longitude: p.longitude },
    suggested: { ...(category && { category }), organizationKind: HOSPITAL.has(p.category!) ? 'HOSPITAL' : category === 'school-college' ? 'SCHOOL' : 'BUSINESS' },
  }
  const add = (kind: 'PHONE' | 'EMAIL' | 'WEBSITE', value: string, label: string): void => {
    if (!rec.contactPoints.some((c) => c.value === value)) rec.contactPoints.push({ kind, value, label })
  }
  for (const text of p.phones) {
    const phone = parsePhone(text)
    if (!phone) { count(removed, 'Phone numbers that are incomplete or not Indian'); continue }
    add('PHONE', phone.value, 'Phone')
    if (phone.class === 'MOBILE' && !rec.flags.includes('MOBILE_NUMBER')) rec.flags.push('MOBILE_NUMBER')
  }
  for (const text of p.websites) {
    const url = ownWebsite(text)
    if (url) add('WEBSITE', url, 'Website')
    else count(removed, 'Social media, Google and broken links given as websites')
  }
  for (const text of p.emails) {
    const email = officeEmail(text)
    if (email) add('EMAIL', email, 'Office email')
    else count(removed, 'Email addresses that may be personal')
  }
  const address = (p.address ?? '').normalize('NFKC').replace(/\\n/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.]+|[\s,.]+$/g, '')
  if (address) {
    if (checkPrivacy({ ...rec, details: { address } }, { personTitles: false }).length) count(removed, 'Addresses that contain a phone number or email')
    else rec.details['address'] = address
  }
  if (/^[1-9]\d{5}$/.test(p.postcode ?? '')) rec.details['pincode'] = p.postcode
  if ((p.confidence ?? 0) < 0.7) rec.flags.push('EXISTENCE_UNCERTAIN')
  if (!category) rec.flags.push('NO_CATEGORY')
  return rec
}

/**
 * The dataset often lists one shop several times. Listings with one name are one shop when they share
 * a phone, or are within a kilometre and do not give different phones, as two branches would.
 */
function dropRepeats(result: CityResult): Business[] {
  const phones = (b: Business): string[] => b.record.contactPoints.filter((c) => c.kind === 'PHONE').map((c) => c.value)
  const best = [...result.businesses].sort((a, b) => (b.place.confidence ?? 0) - (a.place.confidence ?? 0) || a.record.key.localeCompare(b.record.key))
  const byName = new Map<string, Business[]>()
  const kept = new Set<Business>()
  const cityNames = new RegExp(result.city.aliases.map(letters).join('|'), 'g')
  for (const b of best) {
    const id = letters(b.record.name).replace(cityNames, '') || letters(b.record.name)
    const same = byName.get(id) ?? []
    const mine = phones(b)
    const repeat = same.some((k) => {
      const theirs = phones(k)
      if (theirs.some((n) => mine.includes(n))) return true
      return (!mine.length || !theirs.length) && distanceKm(k.place.latitude, k.place.longitude, b.place.latitude, b.place.longitude) < 1
    })
    if (repeat) { count(result.leftOut, 'Repeats of a listing already kept'); continue }
    byName.set(id, [...same, b])
    kept.add(b)
  }
  return result.businesses.filter((b) => kept.has(b))
}

/** One number on three or more listings is usually a call centre or an agent, not the shop. */
function flagSharedPhones(businesses: Business[]): void {
  const uses = new Map<string, number>()
  for (const { record } of businesses) for (const c of record.contactPoints) if (c.kind === 'PHONE') count(uses, c.value)
  for (const { record } of businesses) if (record.contactPoints.some((c) => (uses.get(c.value) ?? 0) >= 3)) record.flags.push('SHARED_PHONE')
}

export const hasPhone = (b: Business): boolean => b.record.contactPoints.some((c) => c.kind === 'PHONE')

/** One set of files per original dataset, because each has its own licence. */
export function toImportFiles(result: CityResult, release: string, collectedAt: string): ImportFile[] {
  const groups = Map.groupBy(result.businesses, (b) => `${b.dataset}\n${b.license}`)
  const files: ImportFile[] = []
  for (const group of groups.values()) {
    const { dataset, license } = group[0]!
    const key = `overture-${dataset.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    const permittedUse = [LICENSES[license], CREDIT[dataset], `Published by Overture Maps Foundation. Details: ${ATTRIBUTION_URL}`].filter(Boolean).join(' ')
    for (let i = 0; i < group.length; i += ROWS_PER_FILE) {
      const part = group.slice(i, i + ROWS_PER_FILE)
      const fileName = `${result.city.key}.${key}.${String(i / ROWS_PER_FILE + 1).padStart(2, '0')}.json`
      files.push({
        formatVersion: 1,
        source: { key, name: `${dataset === 'meta' ? 'Meta' : dataset} places, from Overture Maps`, kind: 'OPEN_DATASET', url: ATTRIBUTION_URL, permittedUse, reviewIntervalDays: REVIEW_DAYS },
        import: { fileName, recordType: 'ORGANIZATION', rowCount: part.length, collectedAt, publishAllowed: true, pages: [] },
        rows: part.map(({ record, place }, n) => {
          const { errors, ...rest } = record
          const main = place.sources.find((s) => s.property === '')!
          const payload: Payload = {
            ...rest,
            provenance: {
              sourceUrl: ATTRIBUTION_URL,
              additionalSourceUrls: [],
              collectedAt,
              sourceUpdatedOn: main.update_time?.slice(0, 10) ?? null,
              permittedUse,
              lastVerifiedAt: null,
              nextReviewAt: new Date(Date.parse(collectedAt) + REVIEW_DAYS * DAY_MS).toISOString(),
              dataset: { release, name: dataset, license, recordId: main.record_id },
            },
          }
          return { rowNumber: n + 1, status: 'SUBMITTED', payload, errors: [...errors, ...checkPrivacy(rest, { personTitles: false })] }
        }),
      })
    }
  }
  return files
}

const lines = (m: Map<string, number>): string[] => [...m].sort((a, b) => b[1] - a[1]).map(([k, n]) => `- ${k}: ${n}`)
const share = (n: number, of: number): string => (of ? `${n} (${Math.round((100 * n) / of)}%)` : '0')

export function renderCoverage(release: string, results: CityResult[]): string {
  const out = ['# Business listings by city', '', `Overture Maps release ${release}. Nobody has verified these listings.`, '',
    '| City | Places in the dataset | Listings kept | With a phone | With a website | With an address |', '|---|---|---|---|---|---|']
  for (const r of results) {
    const b = r.businesses
    const having = (f: (x: Business) => boolean): string => share(b.filter(f).length, b.length)
    out.push(`| ${r.city.name} | ${r.found} | ${b.length} | ${having(hasPhone)} | ${having((x) => x.record.contactPoints.some((c) => c.kind === 'WEBSITE'))} | ${having((x) => Boolean(x.record.details['address']))} |`)
  }
  for (const r of results) {
    const categories = new Map<string, number>()
    const datasets = new Map<string, number>()
    for (const b of r.businesses) {
      count(categories, (b.record.suggested['category'] as string | undefined) ?? 'no category')
      count(datasets, `${b.dataset}, ${b.license}`)
    }
    out.push('', `## ${r.city.name}`, '', '**Kept, by category**', '', ...lines(categories), '', '**By dataset and licence**', '', ...lines(datasets),
      '', '**Left out**', '', ...lines(r.leftOut), '', '**Removed from listings that were kept**', '', ...lines(r.removed))
    if (r.unknownTypes.size) out.push('', '**Types to add to the category list**', '', ...lines(r.unknownTypes))
  }
  return `${out.join('\n')}\n`
}
