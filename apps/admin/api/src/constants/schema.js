// The shared database contract: docs/database/SCHEMA.md. Its enums are copied here EXACTLY (section 3),
// because the Client API writes the same collections. Change them only together with SCHEMA.md.

// The version at the top of SCHEMA.md. GET /api/v1/health shows it.
// v3 (2026-12-02): dynamic provider types, service categories, the admin-owned service catalog, provider service
// applications with their own assessment (practical or online exam), online exams, public and direct patient requests.
const SCHEMA_VERSION = 3;

// Client-side account roles (users.role)
const USER_ROLES = ['patient', 'provider'];

// Patients (patientprofiles.gender and identityStatus, patientverifications.status), SCHEMA.md 5.3
const GENDERS = ['male', 'female'];
const IDENTITY_STATUSES = ['none', 'pending', 'verified', 'rejected'];
const VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'];

// Provider documents (providerdocuments.documentType). The v2 fixed types are still valid; since v3 a provider type
// (or a catalog service) defines its own document keys, so any key that matches DOCUMENT_KEY_PATTERN is valid too.
const DOCUMENT_TYPES = [
  'national_id',
  'degree',
  'internship',
  'license',
  'syndicate_card',
  'bls',
  'experience',
  'certificate',
  'other',
];
const DOCUMENT_KEY_PATTERN = /^[a-z0-9][a-z0-9_]{1,59}$/;
const FILE_FORMATS = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];

// Provider types = the `professions` collection (SCHEMA.md 4.10)
const PROVIDER_TYPE_STATUSES = ['draft', 'active', 'inactive'];
const INTERVIEW_MODES = ['online', 'offline', 'both'];

// The service catalog (4.11) and its categories (4.20)
const CATALOG_STATUSES = ['draft', 'published', 'archived'];
const CATALOG_VISIBILITIES = ['public', 'unlisted'];
const ASSESSMENT_METHODS = ['practical', 'online'];
const PRICING_UNITS = ['visit', 'session', 'hour'];
const DELIVERY_TYPES = ['home_visit', 'clinic', 'online'];
const CURRENCIES = ['EGP'];

// Provider service applications = `providerserviceaccesses` (4.12, state machine 5.4)
const SERVICE_APPLICATION_STATUSES = [
  'new',
  'submitted',
  'under_review',
  'action_required',
  'resubmitted_pending_review',
  'requirements_incomplete',
  'assessment_pending',
  'assessment_scheduled',
  'assessment_in_progress',
  'passed',
  'failed',
  'approved',
  'rejected',
  'revoked',
];
// v2 values kept valid for rows written before scripts/migrateServicesV3.js runs:
// requested = submitted, in_assessment = assessment_scheduled; 'draft' is provider-only until submitted
const LEGACY_ACCESS_STATUSES = ['requested', 'in_assessment'];
const ACCESS_STATUSES = ['draft', ...SERVICE_APPLICATION_STATUSES, ...LEGACY_ACCESS_STATUSES];
// Not decided yet: the admin queue
const OPEN_ACCESS_STATUSES = [
  'new',
  'submitted',
  'under_review',
  'action_required',
  'resubmitted_pending_review',
  'requirements_incomplete',
  'assessment_pending',
  'assessment_scheduled',
  'assessment_in_progress',
  'passed',
  ...LEGACY_ACCESS_STATUSES,
];
const APPLICATION_ASSESSMENT_TYPES = ['practical', 'online', 'none'];
const APPLICATION_ASSESSMENT_STATUSES = ['not_required', 'pending', 'scheduled', 'in_progress', 'completed'];
const REQUIREMENTS_STATUSES = ['pending', 'met', 'incomplete'];
const HISTORY_ACTORS = ['provider', 'admin', 'system'];

// In-app notifications (notifications.type and notifications.entityType)
const NOTIFICATION_TYPES = [
  'booking_confirmed', 'booking_rejected', 'booking_cancelled', 'booking_upcoming', 'booking_completed',
  'booking_reminder', 'booking_no_answer', 'booking_insufficient_balance', 'time_proposed', 'time_proposal_expired',
  'offer_received', 'offer_accepted', 'offer_rejected', 'request_expired', 'request_cancelled', 'request_reopened',
  'service_access_requested', 'assessment_scheduled', 'assessment_result', 'service_approved', 'service_rejected',
  'service_revoked', 'application_decision', 'document_rejected', 'patient_verification_reviewed', 'balance_low',
  'balance_negative', 'top_up_recorded', 'top_up_rejected', 'balance_adjusted',
  // v3
  'service_application_update', 'info_requested', 'online_exam_assigned', 'reschedule_reviewed',
  'direct_request_received', 'direct_request_declined', 'counter_offer_received', 'offer_closed', 'booking_created',
  'service_document_resubmitted', 'service_application_failed', 'assessment_rescheduled', 'documents_approved', 'report_updated', 'review_moderated',
];
const NOTIFICATION_ENTITY_TYPES = [
  'booking', 'service', 'service_access', 'service_request', 'offer', 'assessment', 'provider_application',
  'provider_document', 'patient_verification', 'bank_topup',
  // v3
  'online_exam', 'interview', 'patient_request', 'report', 'review',
];

// Provider application lifecycle (SCHEMA.md 5.1). Admins never see 'draft' (the provider has not submitted it yet).
const APPLICATION_STATUSES = [
  'draft',
  'submitted',
  'under_review',
  'interview_required',
  'approved',
  'rejected',
];

// Each document is reviewed on its own
const DOCUMENT_STATUSES = [
  'pending',
  'pending_review',
  'accepted',
  'approved',
  'rejected',
  'replacement_required',
  'resubmitted_pending_review',
];

// Shared by interviews and practical exams
const ASSESSMENT_TYPES = ['online', 'offline'];
const ASSESSMENT_STATUSES = ['scheduled', 'confirmed', 'completed', 'cancelled', 'rescheduled', 'absent'];
const ASSESSMENT_RESULTS = ['pending', 'passed', 'failed', 'absent'];
const RESCHEDULE_STATUSES = ['pending', 'approved', 'declined'];

// Online exams (4.21) and their attempts (4.22)
const ONLINE_EXAM_STATUSES = ['draft', 'published', 'archived'];
const QUESTION_TYPES = ['mcq', 'multi_select', 'true_false', 'short_answer', 'essay'];
const SHOW_RESULTS_POLICIES = ['immediate', 'after_review'];
const ATTEMPT_STATUSES = ['in_progress', 'submitted', 'graded', 'expired'];

// The service card (services, 5.5): legacy since v3, kept as history only
const SERVICE_STATUSES = ['draft', 'published', 'unpublished'];
const DELIVERY_MODES = ['home_visit'];

// Patient requests (`Patient_Requests`) and offers: the Client API writes them, the Admin API only reads them
const REQUEST_TYPES = ['public', 'direct'];
const REQUEST_STATUSES = ['open', 'assigned', 'cancelled', 'expired', 'declined'];
const OFFER_KINDS = ['offer', 'counter'];
const OFFER_STATUSES = ['sent', 'accepted', 'rejected', 'withdrawn', 'locked', 'closed'];

// Money (SCHEMA.md 4.16 to 4.18): ledger entry types, bank top-up states, platform setting keys
const LEDGER_TYPES = ['welcome_credit', 'top_up', 'commission', 'adjustment'];
const TOPUP_STATUSES = ['pending', 'recorded', 'rejected'];
const SETTING_KEYS = ['commission_rate'];

// Bookings (SCHEMA.md 4.14 and 5.7): the Admin API only reads them
const BOOKING_SOURCES = ['service', 'request', 'direct'];
const BOOKING_STATUSES = [
  'pending_provider', 'pending_payment',
  'confirmed',
  'upcoming',
  'provider_on_the_way',
  'arrived',
  'in_progress',
  'completed',
  'rated',
  'provider_rejected',
  'cancelled',
];
const PAYMENT_METHODS = ['cash', 'visa_simulation'];
const PAYMENT_STATUSES = ['unpaid', 'paid_cash', 'paid_simulation', 'refunded_simulation'];
const CANCELLED_BY = ['patient', 'provider', 'admin', 'system'];

// Egypt's governorates (coverage areas). The same keys are used by both web apps.
const GOVERNORATES = [
  'cairo', 'giza', 'alexandria', 'qalyubia', 'sharqia', 'dakahlia', 'gharbia', 'monufia', 'beheira', 'kafr_el_sheikh',
  'damietta', 'port_said', 'ismailia', 'suez', 'faiyum', 'beni_suef', 'minya', 'asyut', 'sohag', 'qena', 'luxor',
  'aswan', 'red_sea', 'new_valley', 'matrouh', 'north_sinai', 'south_sinai',
];

module.exports = {
  SCHEMA_VERSION,
  USER_ROLES,
  GENDERS,
  IDENTITY_STATUSES,
  VERIFICATION_STATUSES,
  DOCUMENT_TYPES,
  DOCUMENT_KEY_PATTERN,
  FILE_FORMATS,
  PROVIDER_TYPE_STATUSES,
  INTERVIEW_MODES,
  CATALOG_STATUSES,
  CATALOG_VISIBILITIES,
  ASSESSMENT_METHODS,
  PRICING_UNITS,
  DELIVERY_TYPES,
  CURRENCIES,
  SERVICE_APPLICATION_STATUSES,
  LEGACY_ACCESS_STATUSES,
  ACCESS_STATUSES,
  OPEN_ACCESS_STATUSES,
  APPLICATION_ASSESSMENT_TYPES,
  APPLICATION_ASSESSMENT_STATUSES,
  REQUIREMENTS_STATUSES,
  HISTORY_ACTORS,
  NOTIFICATION_TYPES,
  NOTIFICATION_ENTITY_TYPES,
  APPLICATION_STATUSES,
  DOCUMENT_STATUSES,
  ASSESSMENT_TYPES,
  ASSESSMENT_STATUSES,
  ASSESSMENT_RESULTS,
  RESCHEDULE_STATUSES,
  ONLINE_EXAM_STATUSES,
  QUESTION_TYPES,
  SHOW_RESULTS_POLICIES,
  ATTEMPT_STATUSES,
  SERVICE_STATUSES,
  DELIVERY_MODES,
  REQUEST_TYPES,
  REQUEST_STATUSES,
  OFFER_KINDS,
  OFFER_STATUSES,
  LEDGER_TYPES,
  TOPUP_STATUSES,
  SETTING_KEYS,
  BOOKING_SOURCES,
  BOOKING_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  CANCELLED_BY,
  GOVERNORATES,
};
