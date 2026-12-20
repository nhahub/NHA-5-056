/**
 * src/types/enums.ts
 * ------------------------------------------------------------------
 * The product's fixed vocabularies, mirrored EXACTLY from the backend
 * (api/src/constants/{roles,schema,security}.js) plus the display labels
 * the console uses for them.
 *
 * These are the contract between the API's values and the UI. Never invent
 * a value here: if the backend adds one, add it here and nowhere else.
 */

// ------------------------------------------------------------------
// Staff & access (constants/roles.js)
// ------------------------------------------------------------------

export const STAFF_ROLES = ['owner', 'super-admin', 'admin'] as const
export type StaffRole = (typeof STAFF_ROLES)[number]

/** Areas of the platform that can be opened for an account (the owner always has all). */
export const PERMISSION_AREAS = [
  'providers',
  'patients',
  'services',
  'bookings',
  'reports',
  'balance',
  'commission',
  'feedback',
  // patients' private medical information: give it only to medically qualified staff
  'medical',
  'community',
  'provider_applications', 'service_applications', 'practical_exams', 'interviews',
  'community_view', 'community_reports', 'community_delete_posts', 'community_delete_comments',
  'community_categories', 'community_lock', 'community_seo', 'community_audit',
  'staff_create_admin',
] as const
export type PermissionArea = (typeof PERMISSION_AREAS)[number]

export const ROLE_LABELS: Record<StaffRole, string> = {
  owner: 'Owner',
  'super-admin': 'Super Admin',
  admin: 'Admin',
}

export const PERMISSION_LABELS: Record<PermissionArea, string> = {
  providers: 'Providers',
  patients: 'Patients',
  services: 'Services',
  bookings: 'Bookings',
  reports: 'Reports',
  balance: 'Balance',
  commission: 'Commission',
  feedback: 'Reviews & Complaints',
  medical: 'Medical information',
  community: 'Community',
  provider_applications: 'Provider applications', service_applications: 'Service applications',
  practical_exams: 'Practical exams', interviews: 'Interviews',
  community_view: 'Browse community', community_reports: 'Review community reports',
  community_delete_posts: 'Delete community posts', community_delete_comments: 'Delete community comments',
  community_categories: 'Manage community categories', community_lock: 'Lock community comments',
  community_seo: 'Manage community indexing', community_audit: 'View community audit',
  staff_create_admin: 'Create admin accounts',
}

export const ROLE_RANK: Record<StaffRole, number> = {
  owner: 3,
  'super-admin': 2,
  admin: 1,
}

// ------------------------------------------------------------------
// Provider applications (constants/schema.js APPLICATION_STATUSES, DOCUMENT_*)
// ------------------------------------------------------------------

/** Admins never see `draft` (the provider has not submitted yet). */
export const APPLICATION_STATUSES = [
  'submitted',
  'under_review',
  'interview_required',
  'approved',
  'rejected',
] as const
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  interview_required: 'Interview required',
  approved: 'Approved',
  rejected: 'Rejected',
}

export const DOCUMENT_TYPES = [
  'national_id',
  'degree',
  'internship',
  'license',
  'syndicate_card',
  'bls',
  'experience',
  'certificate',
  'other',
] as const
export type DocumentType = (typeof DOCUMENT_TYPES)[number]

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  national_id: 'National ID',
  degree: 'Degree',
  internship: 'Internship',
  license: 'Practice license',
  syndicate_card: 'Syndicate card',
  bls: 'BLS certificate',
  experience: 'Experience certificate',
  certificate: 'Certificate',
  other: 'Other document',
}

export const DOCUMENT_STATUSES = ['pending', 'approved', 'rejected'] as const
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number]

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
}

// ------------------------------------------------------------------
// Assessments / practical exams (ASSESSMENT_*)
// ------------------------------------------------------------------

export const ASSESSMENT_TYPES = ['online', 'offline'] as const
export type AssessmentType = (typeof ASSESSMENT_TYPES)[number]
export const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  online: 'Online',
  offline: 'In person',
}

export const ASSESSMENT_STATUSES = ['scheduled', 'confirmed', 'completed', 'cancelled', 'rescheduled', 'absent'] as const
export type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number]
export const ASSESSMENT_STATUS_LABELS: Record<AssessmentStatus, string> = {
  scheduled: 'Scheduled',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rescheduled: 'Rescheduled',
  absent: 'Absent',
}

export const ASSESSMENT_RESULTS = ['pending', 'passed', 'failed', 'absent'] as const
export type AssessmentResult = (typeof ASSESSMENT_RESULTS)[number]
export const ASSESSMENT_RESULT_LABELS: Record<AssessmentResult, string> = {
  pending: 'Pending',
  passed: 'Passed',
  failed: 'Failed',
  absent: 'Absent',
}

// ------------------------------------------------------------------
// Patients (GENDERS, IDENTITY_STATUSES, VERIFICATION_STATUSES)
// ------------------------------------------------------------------

export const GENDERS = ['male', 'female'] as const
export type Gender = (typeof GENDERS)[number]
export const GENDER_LABELS: Record<Gender, string> = { male: 'Male', female: 'Female' }

export const IDENTITY_STATUSES = ['none', 'pending', 'verified', 'rejected'] as const
export type IdentityStatus = (typeof IDENTITY_STATUSES)[number]
export const IDENTITY_STATUS_LABELS: Record<IdentityStatus, string> = {
  none: 'Not submitted',
  pending: 'Pending',
  verified: 'Verified',
  rejected: 'Rejected',
}

export const VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'] as const
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number]
export const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  pending: 'Pending',
  verified: 'Verified',
  rejected: 'Rejected',
}

// ------------------------------------------------------------------
// Services (ACCESS_STATUSES, SERVICE_STATUSES, DELIVERY_MODES)
// ------------------------------------------------------------------

export const ACCESS_STATUSES = ['requested', 'in_assessment', 'approved', 'rejected', 'revoked'] as const
export type AccessStatus = (typeof ACCESS_STATUSES)[number]
export const ACCESS_STATUS_LABELS: Record<AccessStatus, string> = {
  requested: 'Requested',
  in_assessment: 'In assessment',
  approved: 'Approved',
  rejected: 'Rejected',
  revoked: 'Revoked',
}

export const SERVICE_STATUSES = ['draft', 'published', 'unpublished'] as const
export type ServiceStatus = (typeof SERVICE_STATUSES)[number]
export const SERVICE_STATUS_LABELS: Record<ServiceStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  unpublished: 'Unpublished',
}

export const DELIVERY_MODES = ['home_visit'] as const
export type DeliveryMode = (typeof DELIVERY_MODES)[number]
export const DELIVERY_MODE_LABELS: Record<DeliveryMode, string> = { home_visit: 'Home visit' }

// ------------------------------------------------------------------
// Money (LEDGER_TYPES, TOPUP_STATUSES)
// ------------------------------------------------------------------

export const LEDGER_TYPES = ['welcome_credit', 'top_up', 'commission', 'adjustment'] as const
export type LedgerType = (typeof LEDGER_TYPES)[number]
export const LEDGER_TYPE_LABELS: Record<LedgerType, string> = {
  welcome_credit: 'Welcome credit',
  top_up: 'Top-up',
  commission: 'Commission',
  adjustment: 'Adjustment',
}

export const TOPUP_STATUSES = ['pending', 'recorded', 'rejected'] as const
export type TopupStatus = (typeof TOPUP_STATUSES)[number]
export const TOPUP_STATUS_LABELS: Record<TopupStatus, string> = {
  pending: 'Pending',
  recorded: 'Recorded',
  rejected: 'Rejected',
}

// ------------------------------------------------------------------
// Bookings (BOOKING_*, PAYMENT_*, CANCELLED_BY)
// ------------------------------------------------------------------

export const BOOKING_STATUSES = [
  'pending_provider',
  'pending_payment',
  'confirmed',
  'upcoming',
  'provider_on_the_way',
  'arrived',
  'in_progress',
  'completed',
  'rated',
  'provider_rejected',
  'cancelled',
] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending_provider: 'Awaiting provider',
  pending_payment: 'Awaiting simulated payment',
  confirmed: 'Confirmed',
  upcoming: 'Upcoming',
  provider_on_the_way: 'Provider on the way',
  arrived: 'Arrived',
  in_progress: 'In progress',
  completed: 'Completed',
  rated: 'Rated',
  provider_rejected: 'Provider rejected',
  cancelled: 'Cancelled',
}

export const BOOKING_SOURCES = ['service', 'request', 'direct'] as const
export type BookingSource = (typeof BOOKING_SOURCES)[number]
export const BOOKING_SOURCE_LABELS: Record<BookingSource, string> = {
  service: 'Service',
  request: 'Request',
  direct: 'Direct',
}

export const PAYMENT_STATUSES = ['unpaid', 'paid_cash', 'paid_simulation', 'refunded_simulation'] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  paid_cash: 'Paid (cash)',
  paid_simulation: 'Paid (simulation)',
  refunded_simulation: 'Refunded (simulation)',
}

export const CANCELLED_BY = ['patient', 'provider', 'admin', 'system'] as const
export type CancelledBy = (typeof CANCELLED_BY)[number]
export const CANCELLED_BY_LABELS: Record<CancelledBy, string> = {
  patient: 'Cancelled by patient',
  provider: 'Cancelled by provider',
  system: 'Cancelled by system',
  admin: 'Cancelled by admin',
}

// ------------------------------------------------------------------
// Status tone — a single place that maps any lifecycle value to a UI tone,
// so colour is never the only signal (WCAG: a label always accompanies it).
// ------------------------------------------------------------------

export type StatusTone = 'neutral' | 'info' | 'progress' | 'success' | 'warning' | 'danger'

export const STATUS_TONES: Record<string, StatusTone> = {
  // staff / generic active state
  active: 'success',
  inactive: 'neutral',
  // applications
  submitted: 'info',
  under_review: 'progress',
  interview_required: 'warning',
  approved: 'success',
  rejected: 'danger',
  draft: 'neutral',
  published: 'success',
  unpublished: 'neutral',
  // documents / assessments / verifications
  pending: 'warning',
  verified: 'success',
  scheduled: 'info',
  completed: 'success',
  cancelled: 'neutral',
  rescheduled: 'warning',
  passed: 'success',
  failed: 'danger',
  none: 'neutral',
  // access
  requested: 'info',
  in_assessment: 'progress',
  revoked: 'danger',
  // money
  recorded: 'success',
  // bookings
  pending_provider: 'warning',
  pending_payment: 'warning',
  confirmed: 'info',
  upcoming: 'info',
  provider_on_the_way: 'info',
  arrived: 'info',
  in_progress: 'progress',
  rated: 'success',
  provider_rejected: 'danger',
}

export function statusTone(value: string): StatusTone {
  return STATUS_TONES[value] ?? 'neutral'
}
