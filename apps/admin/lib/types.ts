export type EntityType =
  'ORGANIZATION' | 'DEPARTMENT' | 'DESIGNATION' | 'HELPLINE';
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
  };
  metrics: { helplines: number; offices: number; organizations: number };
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
  history: {
    action: string;
    actorName?: string;
    reason?: string;
    createdAt: string;
  }[];
  importPayload?: ImportPayload;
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
