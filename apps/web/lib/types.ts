/** Answers of the public API, as openapi/openapi.yaml describes them. */
export interface Place {
  id: string;
  type: string;
  name: string;
  nameHi?: string;
}

export interface PlaceNode extends Place {
  ancestors: Place[];
  hasChildren: boolean;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  nameHi?: string;
  children?: Category[];
}

export interface Channel {
  id: string;
  kind: 'PHONE' | 'WHATSAPP' | 'EMAIL' | 'WEBSITE' | 'COMPLAINT_PORTAL';
  label?: string;
  value: string;
}

export interface Freshness {
  state: 'FRESH' | 'DUE_FOR_REVIEW' | 'EXPIRED';
  lastVerifiedAt?: string;
  sourceName?: string;
  sourceUrl?: string;
}

export interface Summary {
  id: string;
  type: 'ORGANIZATION' | 'DEPARTMENT' | 'DESIGNATION' | 'HELPLINE';
  displayName: string;
  displayNameHi?: string;
  summary?: string;
  category?: Category;
  location?: Place;
  badges: { type: string; scope: string; verifiedAt: string }[];
  freshness: Freshness;
  openNow?: boolean;
}

export interface Hours {
  dayOfWeek?: number;
  specialDate?: string;
  opensMinute?: number;
  closesMinute?: number;
  isClosed: boolean;
}

export interface Post {
  id: string;
  title: string;
  titleHi?: string;
  currentOfficer?: string;
  publicChannels: Channel[];
}

export interface Service {
  name: string;
  nameHi?: string;
  description?: string;
  priceMinPaise?: number;
  priceMaxPaise?: number;
}

export interface Listing extends Omit<Summary, 'category'> {
  categories: Category[];
  publicChannels: Channel[];
  services?: Service[];
  hours?: Hours[];
  organization?: {
    website?: string;
    branches: { name: string; addressLine?: string; isPrimary: boolean }[];
  };
  department?: {
    officeAddress?: string;
    complaintProcedure?: string;
    complaintProcedureHi?: string;
    designations: Post[];
  };
}

export interface Results {
  interpretedAs: string[];
  restrictedReason?: string;
  items: Summary[];
  nextCursor?: string;
}

export interface Duty {
  id: string;
  title: string;
  titleHi?: string;
  category: Category;
  department: Summary;
  designation?: Post;
  jurisdiction: Place;
  procedure?: string;
  procedureHi?: string;
  complaintUrl?: string;
  escalation: {
    level: number;
    designation: Post;
    afterDays?: number;
    note?: string;
  }[];
  publicChannels: Channel[];
  freshness: Freshness;
}

export interface Helpline {
  id: string;
  displayName: string;
  displayNameHi?: string;
  category: Category;
  serviceClass: 'OFFICIAL' | 'COMMERCIAL';
  is24x7: boolean;
  channels: Channel[];
  freshness: Freshness;
}

export interface AppConfig {
  enabledDistricts: Place[];
  features: { sampleData: boolean };
  grievanceContact: string;
}

export interface ContactCheck {
  isOfficial: boolean;
  entity?: Summary;
  advice: string;
}
