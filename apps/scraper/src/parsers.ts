import * as cheerio from 'cheerio'
import { asciiDigits, parseEmail, parsePhone, parseWebsite, phonesFrom, splitNumbers, type ParsedContacts } from './contact.ts'
import { suggestPost } from './designations.ts'
import type { DraftRecord, LocationRef, RecordType } from './types.ts'

/** Something deliberately left out, counted in the report by reason. */
export interface Withheld { reason: string; count: number }
export interface Parsed { records: DraftRecord[]; withheld: Withheld[] }

const clean = (text: string): string => text.replace(/[\s\u00a0\u200b\ufeff]+/g, ' ').trim()

export function slug(text: string): string {
  return clean(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
}

function record(recordType: RecordType, key: string, name: string, extra: Partial<DraftRecord> = {}): DraftRecord {
  return { recordType, key, name, contactPoints: [], flags: [], errors: [], details: {}, suggested: {}, ...extra }
}

function addContacts(rec: DraftRecord, found: ParsedContacts): void {
  rec.contactPoints.push(...found.points.filter((p) => !rec.contactPoints.some((q) => q.kind === p.kind && q.value === p.value)))
  rec.flags = [...new Set([...rec.flags, ...found.flags])]
  rec.errors.push(...found.errors)
}

/** The page's own content, without menus, footers and share buttons. */
function content(html: string): cheerio.CheerioAPI {
  const $ = cheerio.load(html)
  $('script, style, noscript, svg, nav, header, footer').remove()
  const main = $('#SkipContent, main').first()
  if (!main.length) throw new Error('page layout not recognised: no main content area')
  return cheerio.load($.html(main))
}

/** Reads the "Last Updated: 07.05.2021" footer as 2021-05-07. */
export function pageUpdatedOn(html: string): string | null {
  const $ = cheerio.load(html)
  const m = /Last Updated:\s*(\d{2})\.(\d{2})\.(\d{4})/.exec(clean($('body').text()))
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null
}

interface Table { headers: string[]; rows: string[][] }

function tables($: cheerio.CheerioAPI): Table[] {
  return $('table').get().map((table) => {
    const rows = $(table).find('tr').get().map((tr) => $(tr).find('th, td').get().map((c) => clean($(c).text())))
    return { headers: (rows[0] ?? []).map((h) => h.toLowerCase()), rows: rows.slice(1) }
  })
}

/** Finds a table by its headings, so a redesigned page fails loudly instead of putting values in the wrong field. */
function tableWith($: cheerio.CheerioAPI, headers: string[]): Table & { col: (h: string) => number } {
  const table = tables($).find((t) => headers.every((h) => t.headers.includes(h)))
  if (!table) throw new Error(`page layout not recognised: no table with columns ${headers.join(', ')}`)
  return { ...table, col: (h) => table.headers.indexOf(h) }
}

const HELPLINE_CATEGORIES: [RegExp, string][] = [
  [/ambulance/i, 'ambulance'], [/child/i, 'child'], [/women/i, 'women'], [/fire/i, 'fire'],
  [/police|crime/i, 'police'], [/disaster|aapda|n\.?d\.?m\.?a/i, 'disaster'], [/lpg|gas leak/i, 'gas-leak'],
  [/mental|telemanas/i, 'mental-health'], [/aids/i, 'health'], [/cm helpline/i, 'public-grievance'],
]
const OUTDATED = /covid|corona/i

/** Reads helplines printed as a list ("Child Helpline – 1098") or as a two-column table. */
export function parseHelplines(html: string, siteKey: string, stdCode: string | undefined, shortNumbersOnly: boolean): Parsed {
  const $ = content(html)
  const entries: { label: string; numbers: string }[] = []
  for (const li of $('li').get()) {
    const m = /^(.*?[^\d\s])\s*((?:\+?\d[\d\s()-]*)(?:(?:[,/&]|and)\s*\d[\d\s()-]*)*)$/.exec(asciiDigits(clean($(li).text())))
    if (m) entries.push({ label: m[1]!.replace(/(helpline)?\s*no\s*[:.–-]*$/i, '$1').replace(/[\s:–-]+$/, ''), numbers: m[2]! })
  }
  for (const t of tables($)) {
    const num = t.headers.findIndex((h) => h.includes('number'))
    const label = t.headers.findIndex((h) => h.includes('description') || h.includes('service'))
    if (num < 0 || label < 0) continue
    for (const r of t.rows) if (r[num] && r[label]) entries.push({ label: r[label], numbers: r[num] })
  }
  if (!entries.length) throw new Error('page layout not recognised: no helplines found')

  const records: DraftRecord[] = []
  let outdated = 0
  let local = 0
  for (const { label, numbers } of entries) {
    if (OUTDATED.test(label)) { outdated++; continue }
    for (const part of splitNumbers(numbers)) {
      const phone = parsePhone(part, stdCode)
      if (shortNumbersOnly && phone && phone.class !== 'SHORT_CODE' && phone.class !== 'TOLL_FREE') { local++; continue }
      const category = HELPLINE_CATEGORIES.find(([re]) => re.test(label))?.[1]
      const rec = record('HELPLINE', `${siteKey}:helpline:${phone?.value ?? slug(part)}`, label, {
        flags: ['EMERGENCY_NUMBER'],
        suggested: { serviceClass: 'OFFICIAL', ...(category && { category }) },
      })
      addContacts(rec, phonesFrom(part, label, stdCode))
      records.push(rec)
    }
  }
  return {
    records,
    withheld: [
      { reason: 'COVID-19 helplines, which are out of date', count: outdated },
      { reason: 'Local numbers of another district', count: local },
    ],
  }
}

export function parseOfficeDirectory(html: string, siteKey: string, stdCode: string): Parsed {
  const t = tableWith(content(html), ['designation', 'office', 'residence', 'cug mobile'])
  const records: DraftRecord[] = []
  let residence = 0
  for (const row of t.rows) {
    const name = row[t.col('designation')]
    if (!name) continue
    // Home numbers of officials are private, even though the site prints them.
    if (/\d/.test(row[t.col('residence')] ?? '')) residence++
    const { id, ...post } = suggestPost(name) ?? {}
    const rec = record('DESIGNATION', `${siteKey}:post:${id ?? slug(name)}`, name, { suggested: post })
    if (!Object.keys(post).length) rec.flags.push('TITLE_NOT_RECOGNISED')
    addContacts(rec, phonesFrom(row[t.col('office')] ?? '', 'Office', stdCode))
    addContacts(rec, phonesFrom(row[t.col('cug mobile')] ?? '', 'Official mobile (CUG)', stdCode))
    if (!rec.contactPoints.length && !rec.errors.length) rec.errors.push('no contact number on the source page')
    records.push(rec)
  }
  return { records, withheld: [{ reason: 'Home phone numbers of officials', count: residence }] }
}

/**
 * Adds the official email and office address to posts already found in the office directory.
 * Officers' names are not collected: the site gives no start date, and names go stale at every transfer.
 */
export function addWhosWho(html: string, siteKey: string, records: DraftRecord[]): { withheld: Withheld[]; enriched: Set<DraftRecord> } {
  const $ = content(html)
  const list = tables($).filter((t) => ['name', 'designation', 'email', 'address', 'phone'].every((h) => t.headers.includes(h)))
  if (!list.length) throw new Error('page layout not recognised: no Who\'s Who table')
  const enriched = new Set<DraftRecord>()
  let names = 0
  let mobiles = 0
  for (const t of list) {
    const at = (row: string[], h: string): string => row[t.headers.indexOf(h)] ?? ''
    for (const row of t.rows) {
      const printed = at(row, 'designation')
      const id = suggestPost(printed)?.id
      const rec = id && records.find((r) => r.key === `${siteKey}:post:${id}`)
      if (!rec) continue
      names++
      enriched.add(rec)
      const email = parseEmail(at(row, 'email'))
      if (email) {
        rec.contactPoints.push({ kind: 'EMAIL', value: email.value, label: 'Office email' })
        if (!email.official) rec.flags.push('NON_OFFICIAL_EMAIL')
      }
      if (at(row, 'address')) rec.details['officeAddress'] = at(row, 'address')
      const phone = parsePhone(at(row, 'phone'))
      if (phone?.class === 'MOBILE' && !rec.contactPoints.some((p) => p.value === phone.value)) mobiles++
    }
  }
  return {
    enriched,
    withheld: [
      { reason: 'Names of current office holders', count: names },
      { reason: 'Mobile numbers not marked as official (CUG)', count: mobiles },
    ],
  }
}

/** Reads one S3WaaS "public utility" page: hospitals, municipalities, universities and so on. */
export function parseUtilities(html: string, siteKey: string, stdCode: string, category: string, organizationKind: string): Parsed {
  const $ = content(html)
  const items = $('li.public-utlty-catg').get()
  if (!items.length) throw new Error('page layout not recognised: no public utility entries')
  const records = items.map((item) => {
    const name = clean($(item).find('h2, h3').first().text())
    const rec = record('ORGANIZATION', `${siteKey}:${category}:${slug(name)}`, name, { suggested: { category, organizationKind } })
    if (!name) rec.errors.push('entry has no name')
    for (const li of $(item).find('ul li').get()) {
      const field = clean($(li).find('strong').first().text()).replace(/\s*:$/, '').toLowerCase()
      const value = clean($(li).text()).replace(/^[^:]*:\s*/, field ? '' : '$&')
      if (!field) rec.details['address'] = [rec.details['address'], value].filter(Boolean).join(', ')
      else if (field.startsWith('phone')) addContacts(rec, phonesFrom(value, 'Office', stdCode))
      else if (field.startsWith('pincode')) rec.details['pincode'] = value
      else if (field.startsWith('website')) {
        const url = parseWebsite(value)
        if (url) rec.contactPoints.push({ kind: 'WEBSITE', value: url, label: 'Website' })
        else rec.errors.push(`"${value}" is not a web address`)
      } else if (field.startsWith('email')) {
        const email = parseEmail(value)
        if (!email) { rec.errors.push(`"${value}" is not an email address`); continue }
        rec.contactPoints.push({ kind: 'EMAIL', value: email.value, label: 'Office email' })
        if (!email.official) rec.flags.push('NON_OFFICIAL_EMAIL')
      }
    }
    return rec
  })
  return { records, withheld: [] }
}

export function parsePoliceStations(html: string, siteKey: string): Parsed {
  const t = tableWith(content(html), ['name of police station'])
  return {
    records: t.rows.flatMap((r) => r[t.col('name of police station')] || []).map((name) =>
      record('ORGANIZATION', `${siteKey}:police-station:${slug(name)}`, `${name} Police Station`, {
        details: { nameOnSource: name },
        suggested: { category: 'police-station', organizationKind: 'INSTITUTION' },
      })),
    withheld: [],
  }
}

export function parsePostOffices(html: string, siteKey: string): Parsed {
  const t = tableWith(content(html), ['office name', 'pincode', 'office type', 'taluk'])
  const records = t.rows.filter((r) => r[t.col('office name')]).map((r) => {
    const name = r[t.col('office name')]!
    const pincode = r[t.col('pincode')] ?? ''
    const rec = record('ORGANIZATION', `${siteKey}:post-office:${slug(name)}-${pincode}`, name, {
      details: { pincode, officeType: r[t.col('office type')], tehsil: r[t.col('taluk')] },
      suggested: { category: 'post-office', organizationKind: 'INSTITUTION' },
    })
    if (!/^[1-9]\d{5}$/.test(pincode)) rec.errors.push(`"${pincode}" is not a PIN code`)
    return rec
  })
  return { records, withheld: [] }
}

/** Reads a citizen service page: what it is for, where to apply online, and which office and helpline handle it. */
export function parseService(html: string, siteKey: string, category: string, stdCode: string): Parsed {
  const $ = content(html)
  const name = clean($('h1').first().text())
  if (!name) throw new Error('page layout not recognised: no service title')
  const rec = record('SERVICE', `${siteKey}:service:${category}`, name, { suggested: { category } })
  const url = parseWebsite($('a.weburl').first().attr('href') ?? '')
  if (url) rec.contactPoints.push({ kind: category === 'public-grievance' ? 'COMPLAINT_PORTAL' : 'WEBSITE', value: url, label: name })
  const office = clean($('h2.heading4').first().text())
  if (office) rec.details['office'] = office
  const phone = /Phone\s*:\s*([\d\s,+()-]+)/.exec(clean($('p').text()))?.[1]
  if (phone) addContacts(rec, phonesFrom(phone, 'Helpline', stdCode))
  if (!rec.contactPoints.length) rec.errors.push('no website or phone number on the source page')
  return { records: [rec], withheld: [] }
}

export interface Place { districtKey: string; districtName: string; districtLgdCode: string | null; stateLgdCode: string | null; state: string }

const norm = (name: string): string => name.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z]/g, '')

const skeleton = (name: string): string => norm(name).replace(/[aeiouyh]/g, '').replace(/(.)\1+/g, '$1')

/**
 * Finds the place a page means when two pages spell it differently, such as "Mariahu" and "Mariyahu".
 * Falls back to comparing consonants, and only accepts that when exactly one place fits.
 */
export function findByName<T extends { name: string }>(places: T[], printed: string): T | undefined {
  const exact = places.find((p) => norm(p.name) === norm(printed))
  if (exact) return exact
  const close = places.filter((p) => skeleton(p.name) === skeleton(printed))
  return close.length === 1 ? close[0] : undefined
}

function location(ref: LocationRef, parent: LocationRef | null, details: Record<string, unknown> = {}): DraftRecord {
  return record('LOCATION', ref.key, ref.name, {
    details: { type: ref.type, lgdCode: ref.lgdCode, parent, ...details },
    flags: parent && !parent.lgdCode ? ['PARENT_CODE_MISSING'] : [],
  })
}

function mostCommon(values: string[]): string {
  const counts = new Map<string, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])[0]![0]
}

/** Builds the state, district, tehsil, town, gram panchayat and village tree, parents first. */
export function parseLocations(villagesHtml: string, tehsilsHtml: string, place: Place): Parsed {
  const tehsilTable = tableWith(content(tehsilsHtml), ['name of tehsil'])
  const tehsilNames = tehsilTable.rows.flatMap((r) => r[tehsilTable.col('name of tehsil')] || [])
  const t = tableWith(content(villagesHtml), ['sub-district', 'village code', 'village name', 'lgd code', 'gram panchayat/ulb name'])

  const lgdKey = (type: string, code: string | null, fallback: string): string => (code ? `lgd:${type}:${code}` : fallback)
  const state: LocationRef = { key: lgdKey('STATE', place.stateLgdCode, `state:${slug(place.state)}`), type: 'STATE', name: place.state, lgdCode: place.stateLgdCode }
  const district: LocationRef = { key: lgdKey('DISTRICT', place.districtLgdCode, `district:${place.districtKey}`), type: 'DISTRICT', name: place.districtName, lgdCode: place.districtLgdCode }
  const tehsils = tehsilNames.map((name): LocationRef => ({ key: `${place.districtKey}:tehsil:${slug(name)}`, type: 'SUBDISTRICT', name, lgdCode: null }))

  const villages = t.rows.filter((r) => r.length >= 6).map((r) => {
    const body = /^(.*)\((Gram Panchayat|Town Panchayat|Municipality|Municipal Corporation)\)(?:-(.*)\(Kshetra Panchayat\))?/.exec(r[5]!)
    return { tehsil: r[1]!, code: r[2]!, name: r[3]!, bodyCode: r[4]!, bodyName: clean(body?.[1] ?? ''), bodyType: body?.[2], block: body?.[3] }
  })

  // A local body belongs to the tehsil that shares its name, or else to the one that holds most of its villages.
  // When its villages are spread over several tehsils the source is probably wrong, so all of them are flagged.
  const bodies = new Map<string, typeof villages>()
  for (const v of villages) if (v.bodyType && v.bodyCode) bodies.set(v.bodyCode, [...(bodies.get(v.bodyCode) ?? []), v])
  const tehsilFor = (printed: string): LocationRef | undefined => findByName(tehsils, printed)

  const bodyRefs = new Map<string, { ref: LocationRef; split: boolean }>()
  const bodyRecords: DraftRecord[] = []
  for (const [code, members] of bodies) {
    const first = members[0]!
    const type = first.bodyType === 'Gram Panchayat' ? 'GRAM_PANCHAYAT' : 'CITY'
    const named = members.map((m) => m.tehsil)
    const tehsil = named.find((n) => norm(n) === norm(first.bodyName)) ?? mostCommon(named)
    const split = new Set(named).size > 1
    const ref: LocationRef = { key: `lgd:${type}:${code}`, type, name: first.bodyName, lgdCode: code }
    bodyRefs.set(code, { ref, split })
    const rec = location(ref, tehsilFor(tehsil) ?? null, first.block ? { block: first.block } : { localBodyType: first.bodyType })
    if (split) rec.flags.push('PLACE_MAPPING_DOUBTFUL')
    if (!tehsilFor(tehsil)) rec.errors.push(`tehsil "${tehsil}" is not on the tehsil page`)
    bodyRecords.push(rec)
  }

  const villageRecords = villages.map((v) => {
    const body = bodyRefs.get(v.bodyCode)
    const parent = body?.ref ?? tehsilFor(v.tehsil) ?? null
    const rec = location({ key: `lgd:VILLAGE:${v.code}`, type: 'VILLAGE', name: v.name, lgdCode: v.code }, parent, { tehsil: v.tehsil, ...(v.block && { block: v.block }) })
    if (!/^\d+$/.test(v.code)) rec.errors.push(`"${v.code}" is not an LGD code`)
    if (!parent) rec.errors.push(`tehsil "${v.tehsil}" is not on the tehsil page`)
    if (!body || body.split) rec.flags.push('PLACE_MAPPING_DOUBTFUL')
    return rec
  })

  return {
    records: [location(state, null), location(district, state), ...tehsils.map((x) => location(x, district)), ...bodyRecords, ...villageRecords],
    withheld: [],
  }
}

/** Marks a number that two official sites describe differently, such as 1090. */
export function compareHelplines(files: DraftRecord[][]): void {
  const all = files.flat()
  for (const rec of all) {
    const number = rec.contactPoints[0]?.value
    if (!number) continue
    const others = all.filter((r) => r !== rec && r.contactPoints[0]?.value === number)
    rec.details['alsoListedAs'] = others.map((r) => ({ key: r.key, name: r.name }))
    const mine = rec.suggested['category']
    if (others.some((r) => r.suggested['category'] !== mine)) rec.flags.push('MEANING_DIFFERS_BETWEEN_SITES')
  }
}
