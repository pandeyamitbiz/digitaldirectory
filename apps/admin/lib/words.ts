/** Plain words for the codes the API sends. */
export const TYPES: Record<string, string> = {
  ORGANIZATION: 'Business or institution',
  DEPARTMENT: 'Government office',
  DESIGNATION: 'Government post',
  HELPLINE: 'Helpline',
  LOCATION: 'Places',
  SERVICE: 'Services',
};
export const STATUSES: Record<string, string> = {
  DRAFT: 'Returned',
  PENDING_REVIEW: 'Waiting for review',
  PUBLISHED: 'Public',
  SUSPENDED: 'Suspended',
  EXPIRED: 'Expired',
  REMOVED: 'Removed',
  SUBMITTED: 'New',
  IN_REVIEW: 'Needs decisions',
  APPROVED: 'Applied',
  REJECTED: 'Not used',
};
/** How someone said their claim to a business can be checked. */
export const CLAIM_METHODS = {
  PUBLIC_PHONE: 'Call the number on the listing',
  REGISTRATION: 'Look up the registration number',
  OTHER: 'See the note',
};

/** Cases, verifications, claims and privacy requests. */
export const CASE_STATUSES: Record<string, string> = {
  OPEN: 'New',
  SUBMITTED: 'New',
  RECEIVED: 'New',
  IN_PROGRESS: 'In progress',
  IN_REVIEW: 'In review',
  IDENTITY_CHECK: 'Checking identity',
  APPEALED: 'Appealed',
  ACTIONED: 'Action taken',
  DISMISSED: 'Dismissed',
  CLOSED: 'Closed',
  VERIFIED: 'Verified',
  APPROVED: 'Approved',
  COMPLETED: 'Done',
  REJECTED: 'Refused',
  REVOKED: 'Withdrawn',
  WITHDRAWN: 'Withdrawn',
  EXPIRED: 'Expired',
};
export const ACCOUNT_STATUSES: Record<string, string> = {
  ACTIVE: 'Active',
  RESTRICTED: 'Restricted',
  SUSPENDED: 'Suspended',
  DELETION_PENDING: 'Being deleted',
  DELETED: 'Deleted',
  INVITED: 'Invited',
  DISABLED: 'Switched off',
  GRANTED: 'Given',
  WITHDRAWN: 'Withdrawn',
  EXPIRED: 'Expired',
  REMOVED: 'Removed',
  TRIAL: 'Trial',
  PAST_DUE: 'Payment late',
  CANCELLED: 'Cancelled',
};
export const TRUST_TIERS: Record<string, string> = {
  UNVERIFIED: 'Not verified',
  NEWLY_VERIFIED: 'Newly verified',
  ESTABLISHED: 'Established',
  SUSPICIOUS: 'Suspicious',
};
export const SEVERITIES: Record<string, string> = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};
export const REPORT_REASONS: Record<string, string> = {
  HARASSMENT: 'Harassment',
  IMPERSONATION: 'Impersonation',
  SPAM: 'Spam',
  FRAUD: 'Fraud',
  WRONG_INFORMATION: 'Wrong information',
  CHILD_SAFETY: 'Child safety',
  PRIVACY: 'Privacy',
  MALICIOUS_LINK: 'Harmful link',
  OTHER: 'Something else',
};
export const VERIFICATION_TYPES: Record<string, string> = {
  BUSINESS: 'Business',
  CREDENTIAL: 'Licence or qualification',
  IDENTITY: 'Identity',
  PHONE: 'Phone',
  OFFICIAL_SOURCE: 'Official source',
};
export const PRIVACY_TYPES: Record<string, string> = {
  ACCESS: 'See their data',
  CORRECTION: 'Correct their data',
  ERASURE: 'Erase their data',
  GRIEVANCE: 'Complaint',
  NOMINATION: 'Name someone to act for them',
};
export const CONSENT_PURPOSES: Record<string, string> = {
  DISCOVERABILITY: 'Be found in search',
  FIELD_VISIBILITY: 'Show parts of a profile',
  CONTACT_SHARING: 'Share a contact',
  COMMERCIAL_CONTACT: 'Offers from businesses',
  MARKETING: 'News from us',
  COMMUNITY_VISIBILITY: 'Be seen in a community',
  CONTACT_SYNC: 'Match the phone book',
  AI_ASSISTANT: 'Use the assistant',
};
export const PLACE_TYPES: Record<string, string> = {
  COUNTRY: 'Country',
  STATE: 'State',
  DISTRICT: 'District',
  SUBDISTRICT: 'Tehsil',
  CITY: 'City or town',
  GRAM_PANCHAYAT: 'Gram panchayat',
  WARD: 'Ward',
  VILLAGE: 'Village',
  LOCALITY: 'Locality',
};
export const CATEGORY_KINDS: Record<string, string> = {
  BUSINESS: 'Businesses',
  PROFESSIONAL: 'Professionals',
  RESPONSIBILITY: 'Government responsibilities',
  EMERGENCY: 'Emergency',
  RESOURCE: 'Community resources',
};
export const COMMUNITY_KINDS: Record<string, string> = {
  HOUSING_SOCIETY: 'Housing society',
  ASSOCIATION: 'Association',
  ALUMNI: 'Alumni group',
  VILLAGE: 'Village',
  ORGANIZATION: 'Organisation',
  OTHER: 'Other',
};
export const COMMUNITY_STATUSES: Record<string, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Public',
  SUSPENDED: 'Suspended',
  REMOVED: 'Removed',
};
export const POLICIES: Record<string, string> = {
  'privacy-notice': 'Privacy notice',
  terms: 'Terms of use',
};
export const MESSAGE_CHANNELS: Record<string, string> = {
  PUSH: 'Push message',
  SMS: 'SMS',
  EMAIL: 'Email',
  IN_APP: 'In the app',
};
export const LANGUAGES: Record<string, string> = { en: 'English', hi: 'Hindi' };
export const INTERVALS: Record<string, string> = {
  MONTH: 'month',
  YEAR: 'year',
};
export const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
export const BLOCKS: Record<string, string> = {
  SOURCE_REQUIRED: 'Add the source this record comes from.',
  SOURCE_NOT_PERMITTED:
    'The source has not given permission to publish. A super administrator records it under Sources.',
  CHECK_REQUIRED:
    'Someone other than the publisher must check the details after the last change.',
  SECOND_PERSON_REQUIRED:
    'You entered or changed this record, so someone else must publish it.',
  DETAILS_REQUIRED: 'Fill in the emergency details.',
};
export const NOTES: Record<string, string> = {
  NOT_SUPPORTED: 'The directory has no place for this kind of record yet',
  CHANGED_BY_A_PERSON:
    'Differs from a record that people have worked on. Applying it takes that record back to review',
  POSSIBLE_DUPLICATE: 'Another record has the same number or name',
  NO_CATEGORY: 'Choose an emergency category',
  NO_DEPARTMENT: 'No department known. Create this post by hand',
  PLACE_DOUBTFUL: 'The source is unclear about where this place belongs',
  PARENT_MISSING: 'The place above it is not applied yet',
};
export const ACTIONS: Record<string, string> = {
  'entity.created': 'Entered',
  'entity.updated': 'Changed',
  'entity.checked': 'Checked',
  'entity.published': 'Published',
  'entity.suspended': 'Suspended',
  'entity.removed': 'Removed',
  'entity.returned': 'Returned for changes',
  'emergency.candidate_loaded': 'Loaded as a candidate',
  'import.uploaded': 'Import uploaded',
  'import.applied': 'Import applied',
  'import.rejected': 'Import rejected',
  'import.row_applied': 'Import row applied',
  'import.row_rejected': 'Import row rejected',
  'source.created': 'Source added',
  'source.permission_recorded': 'Permission recorded',
  'source.permission_withdrawn': 'Permission withdrawn',
  'admin.signed_in': 'Signed in',
  'admin.invited': 'Administrator invited',
  'admin.disabled': 'Administrator disabled',
  'admin.updated': 'Administrator changed',
  'admin.reset': 'New setup code made',
  'role.created': 'Role added',
  'role.updated': 'Role changed',
  'role.deleted': 'Role deleted',
  'case.opened': 'Case opened',
  'case.take': 'Case taken',
  'case.release': 'Case given back',
  'case.hide_listing': 'Listing hidden from a case',
  'case.restrict_user': 'Account restricted from a case',
  'case.suspend_user': 'Account suspended from a case',
  'case.resolve': 'Case closed with action',
  'case.dismiss': 'Case dismissed',
  'case.appeal': 'Case appealed',
  'verification.opened': 'Verification opened',
  'verification.take': 'Verification taken',
  'verification.verify': 'Verified',
  'verification.reject': 'Verification refused',
  'verification.revoke': 'Verification withdrawn',
  'claim.approved': 'Business claim approved',
  'claim.rejected': 'Business claim refused',
  'privacy.opened': 'Privacy request entered',
  'privacy.take': 'Privacy request taken',
  'privacy.identity_confirmed': 'Identity confirmed',
  'privacy.complete': 'Privacy request done',
  'privacy.reject': 'Privacy request refused',
  'user.restricted': 'Account restricted',
  'user.suspended': 'Account suspended',
  'user.restored': 'Account restored',
  'user.trust_changed': 'Trust level changed',
  'user.detail_revealed': 'Private detail shown',
  'user.erased': 'Account erased',
  'limits.updated': 'Abuse limits changed',
  'location.created': 'Place added',
  'location.updated': 'Place changed',
  'location.deleted': 'Place deleted',
  'category.created': 'Category added',
  'category.updated': 'Category changed',
  'category.deleted': 'Category deleted',
  'skill.created': 'Skill added',
  'skill.updated': 'Skill changed',
  'skill.merged': 'Skills merged',
  'skill.deleted': 'Skill deleted',
  'source.updated': 'Source changed',
  'source.deleted': 'Source deleted',
  'page.created': 'Help page added',
  'page.updated': 'Help page changed',
  'page.deleted': 'Help page deleted',
  'policy.added': 'Policy version added',
  'policy.deleted': 'Policy version deleted',
  'template.created': 'Message template added',
  'template.updated': 'Message template changed',
  'template.deleted': 'Message template deleted',
  'community.created': 'Community added',
  'community.updated': 'Community changed',
  'community.member_updated': 'Community member changed',
  'plan.created': 'Plan added',
  'plan.updated': 'Plan changed',
  'plan.deleted': 'Plan deleted',
  'audit.viewed': 'Audit log opened',
};
export const CHANNELS: Record<string, string> = {
  PHONE: 'Phone',
  WHATSAPP: 'WhatsApp',
  EMAIL: 'Email',
  WEBSITE: 'Website',
  COMPLAINT_PORTAL: 'Complaint portal',
};
export const ORGANIZATION_KINDS: Record<string, string> = {
  BUSINESS: 'Business',
  HOSPITAL: 'Hospital',
  AMBULANCE_PROVIDER: 'Ambulance provider',
  SCHOOL: 'School',
  NGO: 'NGO',
  INSTITUTION: 'Institution',
  UTILITY: 'Utility',
  OTHER: 'Other',
};

export const word = (words: Record<string, string>, code: string) =>
  words[code] ?? code.toLowerCase().replaceAll('_', ' ').replaceAll('.', ' ');

/** Some of the words, for a filter that does not offer all of them. */
export const only = (words: Record<string, string>, ...codes: string[]) =>
  Object.fromEntries(codes.map((code) => [code, word(words, code)]));

/** Every reader works on Indian time, wherever the server runs. */
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });
export const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Kolkata',
  });
/** A date for a date field, which wants YYYY-MM-DD. */
export const dayValue = (iso: string) =>
  new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
export const rupees = (paise: number) =>
  (paise / 100).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 ? 2 : 0,
  });
/** Minutes after midnight as a time. More than a day is the next morning. */
export const clock = (minutes: number) =>
  [Math.floor(minutes / 60) % 24, minutes % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
