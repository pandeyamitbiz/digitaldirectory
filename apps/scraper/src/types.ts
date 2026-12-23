export type ContactKind = 'PHONE' | 'EMAIL' | 'WEBSITE' | 'COMPLAINT_PORTAL'

export interface ContactPoint {
  kind: ContactKind
  /** E.164 for Indian numbers, plain digits for short codes and toll-free numbers. */
  value: string
  label: string
}

export type RecordType = 'LOCATION' | 'DESIGNATION' | 'ORGANIZATION' | 'HELPLINE' | 'SERVICE'

/** The subset of the app's location types this scraper can produce. */
export type LocationType = 'STATE' | 'DISTRICT' | 'SUBDISTRICT' | 'CITY' | 'GRAM_PANCHAYAT' | 'VILLAGE'

export interface LocationRef {
  key: string
  type: LocationType
  name: string
  lgdCode: string | null
}

/** Something a reviewer must look at. A flag never blocks the import; an error does. */
export type Flag =
  | 'EMERGENCY_NUMBER'
  | 'SOURCE_PAGE_OLD'
  | 'SOURCE_PAGE_UNDATED'
  | 'MOBILE_NUMBER'
  | 'STD_CODE_ADDED'
  | 'NON_OFFICIAL_EMAIL'
  | 'MEANING_DIFFERS_BETWEEN_SITES'
  | 'PLACE_MAPPING_DOUBTFUL'
  | 'PARENT_CODE_MISSING'
  | 'TITLE_NOT_RECOGNISED'
  | 'EXISTENCE_UNCERTAIN'
  | 'SHARED_PHONE'
  | 'NO_CATEGORY'

/** What a page parser produces, before provenance is attached. */
export interface DraftRecord {
  recordType: RecordType
  /** Stable across runs, so a second import updates instead of duplicating. */
  key: string
  name: string
  contactPoints: ContactPoint[]
  flags: Flag[]
  errors: string[]
  /** Facts copied from the source page. */
  details: Record<string, unknown>
  /** Our guesses, kept apart from the facts so a reviewer can tell them apart. */
  suggested: Record<string, unknown>
}

export interface Provenance {
  sourceUrl: string
  /** Other pages that contributed a field, such as the office email. */
  additionalSourceUrls: string[]
  collectedAt: string
  /** The date the website says the page was last updated, if it says so. */
  sourceUpdatedOn: string | null
  permittedUse: string
  /** Always null here: collecting a record is not verifying it. */
  lastVerifiedAt: null
  nextReviewAt: string
  /** Set for rows from an open dataset. */
  dataset?: { release: string; name: string; license: string; recordId: string | null }
}

export type Payload = Omit<DraftRecord, 'errors'> & { provenance: Provenance }

export interface ImportRow {
  rowNumber: number
  status: 'SUBMITTED'
  payload: Payload
  errors: string[]
}

export interface ImportFile {
  formatVersion: 1
  source: {
    key: string
    name: string
    kind: 'OFFICIAL_WEBSITE' | 'OPEN_DATASET'
    url: string
    permittedUse: string
    reviewIntervalDays: number
  }
  import: {
    fileName: string
    recordType: RecordType
    rowCount: number
    collectedAt: string
    /** For a website, false until its owner has given permission. For a dataset, true when its licence allows reuse. */
    publishAllowed: boolean
    /** The web pages read. Empty for a dataset. */
    pages: { url: string; fetchedAt: string; sha256: string; sourceUpdatedOn: string | null }[]
  }
  rows: ImportRow[]
}

export interface Permission {
  status: 'PERMISSION_REQUIRED' | 'GRANTED'
  policyUrl: string
  /** What the policy says, in our words. */
  terms: string
  /** Where the written permission is kept, such as an email subject and date. Required for GRANTED. */
  reference: string | null
}

export interface SiteConfig {
  key: string
  name: string
  baseUrl: string
  permission: Permission
}

export interface PageConfig {
  /** Paths are relative to the site. Only the pages listed here are ever fetched. */
  helplines?: string
  officeDirectory?: string
  whosWho?: string
  villages?: string
  tehsils?: string
  policeStations?: string
  pinCodes?: string
  utilities?: { path: string; category: string; organizationKind: string }[]
  services?: { path: string; category: string }[]
}

export interface DistrictConfig {
  district: { key: string; name: string; lgdCode: string | null; state: string; stateLgdCode: string | null }
  /** Used to complete the short local numbers printed in the office directory. */
  stdCode: string
  site: SiteConfig
  pages: PageConfig
  /** Other official sites whose helpline page is compared with this one. Only short and toll-free numbers are taken. */
  helplineCrossChecks: (SiteConfig & { path: string })[]
}
