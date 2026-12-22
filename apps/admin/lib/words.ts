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
