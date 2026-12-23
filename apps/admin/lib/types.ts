export type EntityType =
  | 'ORGANIZATION'
  | 'DEPARTMENT'
  | 'DESIGNATION'
  | 'HELPLINE';
export type ImportDecision = 'APPLY' | 'REJECT';

export interface Page<T> {
  items: T[];
  nextCursor?: string;
}
export interface Me {
  id: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  scopeLocations: { id: string; name: string }[];
}
interface Queue {
  count: number;
  oldest?: string;
}
export interface Dashboard {
  queues: {
    emergency: Queue;
    review: Queue;
    dueForReview: Queue;
    imports: Queue;
    responsibilities: Queue;
    responsibilitiesDue: Queue;
    /** Only for people whose role covers the queue. */
    cases?: Queue;
    verifications?: Queue;
    claims?: Queue;
    privacyRequests?: Queue;
  };
  metrics: {
    helplines: number;
    offices: number;
    organizations: number;
    users?: number;
  };
  health: {
    searchUpdatesWaiting: number;
    oldestUpdate?: string;
    searchUpdatesFailed: number;
  };
}
export interface Channel {
  kind: string;
  label?: string;
  value: string;
}
export interface Listing {
  id: string;
  type: EntityType;
  status: string;
  displayName: string;
  displayNameHi?: string;
  summary?: string;
  summaryHi?: string;
  locationId?: string;
  locationName?: string;
  categoryIds: string[];
  sourceId?: string;
  sourceName?: string;
  sourceReference?: string;
  lastVerifiedAt?: string;
  nextReviewAt?: string;
  version: number;
  publicChannels: Channel[];
  details: Record<string, string | boolean | undefined>;
  emergency?: {
    categoryId: string;
    serviceClass: string;
    isNational: boolean;
    is24x7: boolean;
    sortOrder: number;
    isApproved: boolean;
  };
}
export interface ListingDetail extends Listing {
  publishBlocks: string[];
  history: HistoryEntry[];
  importPayload?: ImportPayload;
  business?: Business;
}
export interface HistoryEntry {
  action: string;
  actorName?: string;
  reason?: string;
  createdAt: string;
}
export interface Business {
  branches: {
    id: string;
    name: string;
    locationId: string;
    locationName: string;
    addressLine?: string;
  }[];
  services: {
    id: string;
    name: string;
    nameHi?: string;
    priceMinPaise?: number;
    priceMaxPaise?: number;
    isActive: boolean;
  }[];
  hours: { dayOfWeek: number; opensMinute: number; closesMinute: number }[];
}
export interface OfficeRef {
  id: string;
  name: string;
  status: string;
}
export interface Responsibility {
  id: string;
  status: string;
  version: number;
  title: string;
  titleHi?: string;
  categoryId: string;
  categoryName: string;
  department: OfficeRef;
  designation?: OfficeRef;
  locationId: string;
  locationName: string;
  procedure?: string;
  procedureHi?: string;
  complaintUrl?: string;
  escalation: { designation: OfficeRef; afterDays?: number; note?: string }[];
  sourceId: string;
  sourceName: string;
  sourceReference: string;
  lastVerifiedAt?: string;
  nextReviewAt?: string;
}
export type ResponsibilityDetail = Responsibility &
  Pick<ListingDetail, 'publishBlocks' | 'history'>;
export interface Category {
  id: string;
  kind: string;
  name: string;
}
export interface DataSource {
  id: string;
  name: string;
  kind: string;
  url?: string;
  permittedUse: string;
  publishAllowed: boolean;
  permissionReference?: string;
  reviewIntervalDays: number;
  isActive: boolean;
}
export interface Import {
  id: string;
  status: string;
  recordType: string;
  fileName?: string;
  sourceName: string;
  publishAllowed: boolean;
  importedById: string;
  importedByName: string;
  createdAt: string;
  rowCount: number;
  waiting: number;
  review: number;
  applied: number;
  rejected: number;
  invalid: number;
}
export interface ImportPayload {
  name: string;
  contactPoints: Channel[];
  flags: string[];
  suggested: Record<string, unknown>;
  details: Record<string, unknown>;
  provenance: { sourceUrl: string };
}
export interface ImportRow {
  id: string;
  rowNumber: number;
  payload: ImportPayload;
  errors?: string[];
  reviewNote?: string;
  duplicateOfId?: string;
  entityId?: string;
  status: string;
}
export interface AuditEntry {
  id: string;
  actorType: string;
  actorName?: string;
  action: string;
  objectType: string;
  objectId?: string;
  reason?: string;
  createdAt: string;
}
export interface Option {
  id: string;
  label: string;
}
export type PickerKind =
  | 'place'
  | 'anyplace'
  | 'office'
  | 'post'
  | 'business'
  | 'listing'
  | 'account'
  | 'skill';

export interface Account {
  id: string;
  displayName?: string;
  phoneMasked?: string;
  hasEmail?: boolean;
  status: string;
  trustTier: string;
  createdAt: string;
  openReports: number;
}
export interface AccountDetail extends Account {
  profiles: { id: string; type: string; displayName: string; status: string }[];
  openCases: {
    kind: 'MODERATION' | 'PRIVACY' | 'VERIFICATION';
    id: string;
    isMine: boolean;
  }[];
  history: HistoryEntry[];
}
interface Subject {
  id?: string;
  displayName: string;
}
export interface ModerationCase {
  id: string;
  status: string;
  severity: string;
  dueAt: string;
  createdAt: string;
  assignee?: string;
  assigneeId?: string;
  resolution?: string;
  subjectKind: 'LISTING' | 'ACCOUNT';
  subjectType?: string;
  subjectStatus?: string;
  subject: Subject;
  reports: {
    id: string;
    reason: string;
    details?: string;
    message?: string;
    createdAt: string;
  }[];
  history: HistoryEntry[];
}
export interface Verification {
  id: string;
  type: string;
  scope: string;
  status: string;
  subject: Subject;
  submittedAt: string;
  evidenceCount: number;
  method?: string;
  reviewer?: string;
  reviewerId?: string;
  decisionReason?: string;
  verifiedAt?: string;
  expiresAt?: string;
  history?: HistoryEntry[];
}
export interface Claim {
  id: string;
  organizationId: string;
  organizationName: string;
  claimantId: string;
  claimantName?: string;
  status: string;
  decisionNote?: string;
  createdAt: string;
  hasEvidence: boolean;
}
export interface Evidence {
  method?: string;
  issuer?: string;
  reference?: string;
  note?: string;
}
export interface ReviewedFields {
  name?: string;
  nameHi?: string;
  categoryIds?: string[];
  website?: string;
  publicPhone?: string;
  publicEmail?: string;
}
export interface BusinessChange {
  id: string;
  displayName: string;
  current: ReviewedFields;
  change: ReviewedFields;
  changedAt: string;
}
export interface PrivacyRequest {
  id: string;
  type: string;
  status: string;
  details?: string;
  userId?: string;
  userName?: string;
  assignee?: string;
  assigneeId?: string;
  createdAt: string;
  dueAt: string;
  resolution?: string;
  history?: HistoryEntry[];
}
export interface Consent {
  id: string;
  userId?: string;
  purpose: string;
  policyVersion: string;
  status: string;
  source?: string;
  grantedAt: string;
  withdrawnAt?: string;
}
export interface RiskAccount {
  userId: string;
  displayName?: string;
  status: string;
  trustTier: string;
  score: number;
  signals: { kind: string; score: number; createdAt: string }[];
}
export interface AbuseLimit {
  tier: string;
  key: string;
  value: number;
}

export interface Alias {
  term: string;
  locale: string;
}
export interface Place {
  id: string;
  type: string;
  name: string;
  nameHi?: string;
  parentId?: string;
  parentName?: string;
  lgdCode?: string;
  pincode?: string;
  isEnabled: boolean;
  children: number;
  uses: number;
}
export interface CategoryDetail extends Category {
  slug: string;
  nameHi?: string;
  icon?: string;
  parentId?: string;
  sortOrder: number;
  isActive: boolean;
  aliases: Alias[];
  children: number;
  uses: number;
}
export interface Skill {
  id: string;
  slug: string;
  name: string;
  nameHi?: string;
  categoryId?: string;
  categoryName?: string;
  isActive: boolean;
  aliases: Alias[];
  uses: number;
}

export interface HelpPage {
  slug: string;
  locale: string;
  title: string;
  body: string;
  isPublished: boolean;
  updatedAt: string;
}
export interface Policy {
  id: string;
  key: string;
  version: string;
  locale: string;
  body: string;
  effectiveAt: string;
}
export interface Template {
  id: string;
  key: string;
  channel: string;
  locale: string;
  title?: string;
  body: string;
  dltTemplateId?: string;
  isActive: boolean;
}
export interface Community {
  id: string;
  name: string;
  kind: string;
  description?: string;
  locationId?: string;
  locationName?: string;
  ownerId: string;
  ownerName: string;
  status: string;
  memberCount: number;
}
export interface CommunityDetail extends Community {
  members: { id: string; displayName: string; role: string; status: string }[];
  history: HistoryEntry[];
}
export interface Plan {
  id: string;
  key: string;
  name: string;
  pricePaise: number;
  interval: string;
  features: string[];
  isActive: boolean;
  subscriptions?: number;
}
export interface Subscription {
  id: string;
  plan: Plan;
  holder: string;
  status: string;
  currentPeriodEnd: string;
  payments: {
    id: string;
    amountPaise: number;
    status: string;
    invoiceNumber?: string;
    paidAt?: string;
  }[];
}
export interface Analytics {
  from: string;
  to: string;
  northStar: number;
  searches: number;
  searchSuccessRate?: number;
  searchUseRate?: number;
  zeroResultQueries: { query: string; count: number }[];
  requests: number;
  requestAcceptanceRate?: number;
  retention30Day?: number;
}

export interface Grant {
  roleKey: string;
  roleName?: string;
  scopeLocationId?: string;
  scopeLocationName?: string;
  scopeDepartmentId?: string;
  scopeDepartmentName?: string;
  expiresAt?: string;
}
export interface Administrator {
  id: string;
  email: string;
  fullName: string;
  status: string;
  roles: Grant[];
  lastLoginAt?: string;
}
export interface Role {
  id: string;
  key: string;
  name: string;
  permissions: string[];
  holders: number;
  isBuiltIn: boolean;
  isEditable: boolean;
}
export interface Roles {
  items: Role[];
  permissions: { key: string; description: string }[];
}
