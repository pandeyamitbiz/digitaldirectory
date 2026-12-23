import type { Fetcher, Page } from './fetcher.ts'
import {
  addWhosWho, compareHelplines, pageUpdatedOn, parseHelplines, parseLocations, parseOfficeDirectory,
  parsePoliceStations, parsePostOffices, parseService, parseUtilities, type Parsed, type Withheld,
} from './parsers.ts'
import { checkPrivacy } from './privacy.ts'
import type { DistrictConfig, DraftRecord, ImportFile, RecordType, SiteConfig } from './types.ts'

/** Days until a record must be checked again. From the admin guide: 30 for emergency numbers, 90 for official records. */
export const REVIEW_DAYS: Record<RecordType, number> = { HELPLINE: 30, DESIGNATION: 90, SERVICE: 90, ORGANIZATION: 180, LOCATION: 365 }
const OLD_PAGE_DAYS = 365
const DAY_MS = 86_400_000

export interface Collected {
  files: ImportFile[]
  withheld: Withheld[]
  failures: { page: string; error: string }[]
}

type Tagged = { rec: DraftRecord; page: Page }

export async function collect(config: DistrictConfig, fetcher: Fetcher): Promise<Collected> {
  const { site, pages, stdCode } = config
  const withheld: Withheld[] = []
  const failures: Collected['failures'] = []
  const tagged: Tagged[] = []
  const pagesUsed = new Map<DraftRecord, Page[]>()

  const load = (s: SiteConfig, path: string): Promise<Page> => fetcher.get(new URL(path, s.baseUrl).href)
  /** One broken page must not lose the others, but it must never pass silently either. */
  const step = async (name: string, work: () => Promise<void>): Promise<void> => {
    try { await work() } catch (err) { failures.push({ page: name, error: (err as Error).message }) }
  }
  const keep = (page: Page, parsed: Parsed): void => {
    withheld.push(...parsed.withheld)
    tagged.push(...parsed.records.map((rec) => ({ rec, page })))
  }

  if (pages.officeDirectory) {
    const path = pages.officeDirectory
    await step(path, async () => {
      const page = await load(site, path)
      keep(page, parseOfficeDirectory(page.html, site.key, stdCode))
    })
    if (pages.whosWho) {
      const who = pages.whosWho
      await step(who, async () => {
        const page = await load(site, who)
        const posts = tagged.filter((t) => t.rec.recordType === 'DESIGNATION').map((t) => t.rec)
        const { withheld: left, enriched } = addWhosWho(page.html, site.key, posts)
        withheld.push(...left)
        for (const rec of enriched) pagesUsed.set(rec, [page])
      })
    }
  }
  for (const u of pages.utilities ?? []) {
    await step(u.path, async () => {
      const page = await load(site, u.path)
      keep(page, parseUtilities(page.html, site.key, stdCode, u.category, u.organizationKind))
    })
  }
  for (const s of pages.services ?? []) {
    await step(s.path, async () => {
      const page = await load(site, s.path)
      keep(page, parseService(page.html, site.key, s.category, stdCode))
    })
  }
  if (pages.policeStations) {
    const path = pages.policeStations
    await step(path, async () => { const page = await load(site, path); keep(page, parsePoliceStations(page.html, site.key)) })
  }
  if (pages.pinCodes) {
    const path = pages.pinCodes
    await step(path, async () => { const page = await load(site, path); keep(page, parsePostOffices(page.html, site.key)) })
  }
  if (pages.villages && pages.tehsils) {
    const [villages, tehsils] = [pages.villages, pages.tehsils]
    await step(villages, async () => {
      const page = await load(site, villages)
      const tehsilPage = await load(site, tehsils)
      const d = config.district
      keep(page, parseLocations(page.html, tehsilPage.html, {
        districtKey: d.key, districtName: d.name, districtLgdCode: d.lgdCode, state: d.state, stateLgdCode: d.stateLgdCode,
      }))
    })
  }

  // Helplines last, one file per site, so each number keeps its own source.
  const helplines: { site: SiteConfig; page: Page; parsed: Parsed }[] = []
  const helplineSites = [
    ...(pages.helplines ? [{ site, path: pages.helplines, own: true }] : []),
    ...config.helplineCrossChecks.map((c) => ({ site: c as SiteConfig, path: c.path, own: false })),
  ]
  for (const h of helplineSites) {
    await step(new URL(h.path, h.site.baseUrl).href, async () => {
      const page = await load(h.site, h.path)
      helplines.push({ site: h.site, page, parsed: parseHelplines(page.html, h.site.key, h.own ? stdCode : undefined, !h.own) })
    })
  }
  compareHelplines(helplines.map((h) => h.parsed.records))
  for (const h of helplines) withheld.push(...h.parsed.withheld)

  const files: ImportFile[] = []
  const types: RecordType[] = ['LOCATION', 'DESIGNATION', 'ORGANIZATION', 'SERVICE']
  for (const type of types) {
    const some = tagged.filter((t) => t.rec.recordType === type)
    if (some.length) files.push(toImportFile(site, type, some, pagesUsed))
  }
  for (const h of helplines) {
    if (h.parsed.records.length) files.push(toImportFile(h.site, 'HELPLINE', h.parsed.records.map((rec) => ({ rec, page: h.page })), pagesUsed))
  }
  return { files, withheld: sumWithheld(withheld), failures }
}

export function permittedUse(site: SiteConfig): string {
  const { status, terms, policyUrl, reference } = site.permission
  return status === 'GRANTED'
    ? `Permission given (${reference}). ${terms} Policy: ${policyUrl}`
    : `Internal review only until permission is recorded. ${terms} Policy: ${policyUrl}`
}

function toImportFile(site: SiteConfig, recordType: RecordType, tagged: Tagged[], extraPages: Map<DraftRecord, Page[]>): ImportFile {
  if (site.permission.status === 'GRANTED' && !site.permission.reference) {
    throw new Error(`${site.key}: permission is GRANTED but no reference to the written permission is recorded`)
  }
  const days = REVIEW_DAYS[recordType]
  const use = permittedUse(site)
  const seen = new Map<string, number>()
  const pages = new Map<string, Page>()

  // Reading the date parses the whole page, so do it once per page, not once per row.
  const dates = new Map<string, string | null>()
  const updatedOn = (p: Page): string | null => {
    if (!dates.has(p.url)) dates.set(p.url, pageUpdatedOn(p.html))
    return dates.get(p.url) ?? null
  }

  const rows = tagged.map(({ rec, page }, i): ImportFile['rows'][number] => {
    for (const p of [page, ...(extraPages.get(rec) ?? [])]) pages.set(p.url, p)
    const { errors, ...payload } = rec
    const updated = updatedOn(page)
    const collected = Date.parse(page.fetchedAt)
    const flags = new Set(payload.flags)
    if (!updated) flags.add('SOURCE_PAGE_UNDATED')
    else if (collected - Date.parse(updated) > OLD_PAGE_DAYS * DAY_MS) flags.add('SOURCE_PAGE_OLD')

    const rowErrors = [...errors, ...checkPrivacy(payload)]
    const earlier = seen.get(rec.key)
    if (earlier) rowErrors.push(`duplicate of row ${earlier}`)
    else seen.set(rec.key, i + 1)

    return {
      rowNumber: i + 1,
      status: 'SUBMITTED',
      payload: {
        ...payload,
        flags: [...flags],
        provenance: {
          sourceUrl: page.url,
          additionalSourceUrls: (extraPages.get(rec) ?? []).map((p) => p.url),
          collectedAt: page.fetchedAt,
          sourceUpdatedOn: updated,
          permittedUse: use,
          lastVerifiedAt: null,
          nextReviewAt: new Date(collected + days * DAY_MS).toISOString(),
        },
      },
      errors: rowErrors,
    }
  })

  const fetched = [...pages.values()]
  return {
    formatVersion: 1,
    source: { key: site.key, name: site.name, kind: 'OFFICIAL_WEBSITE', url: site.baseUrl, permittedUse: use, reviewIntervalDays: days },
    import: {
      fileName: `${site.key}.${recordType.toLowerCase()}.json`,
      recordType,
      rowCount: rows.length,
      collectedAt: fetched.map((p) => p.fetchedAt).sort().at(-1)!,
      publishAllowed: site.permission.status === 'GRANTED',
      pages: fetched.map((p) => ({ url: p.url, fetchedAt: p.fetchedAt, sha256: p.sha256, sourceUpdatedOn: updatedOn(p) })),
    },
    rows,
  }
}

function sumWithheld(items: Withheld[]): Withheld[] {
  const sums = new Map<string, number>()
  for (const { reason, count } of items) if (count) sums.set(reason, (sums.get(reason) ?? 0) + count)
  return [...sums].map(([reason, count]) => ({ reason, count }))
}
