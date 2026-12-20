/**
 * src/features/services/types/index.ts
 * ------------------------------------------------------------------
 * TypeScript types for services module matching backend contracts exactly.
 */

// ============================================================
// Service Catalog (v3) — mirrors the Admin API `servicecatalogs` schema.
// ============================================================

export type ServiceCatalogStatus = 'draft' | 'published' | 'archived';
export type AssessmentMethod = 'practical' | 'online';
export type PricingUnit = 'visit' | 'session' | 'hour';
export type DeliveryType = 'home_visit' | 'clinic' | 'online';
export type CatalogVisibility = 'public' | 'unlisted';
export type CatalogAssessmentFilter = AssessmentMethod | 'none';

export interface ServiceCatalogProfession {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
}

export interface ServiceCategoryRef {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  icon?: string | null;
}

/** One document a provider must (or may) upload for this service. */
export interface ServiceDocumentRequirement {
  key: string;
  nameAr: string;
  nameEn: string;
  description?: string;
  required?: boolean;
  acceptedFormats?: string[];
  maxSizeMb?: number;
  expiryRequired?: boolean;
  displayOrder?: number;
  legacyType?: string;
}

/** One additional requirement, stored in both languages. At least one side is filled. */
export interface ServiceCatalogAdditionalRequirement {
  nameEn: string;
  nameAr: string;
}

export interface ServiceCatalogRequirementsDetail {
  qualifications?: string[];
  experienceYears?: number;
  skills?: string[];
  certificates?: string[];
  documents?: ServiceDocumentRequirement[];
  additional?: ServiceCatalogAdditionalRequirement[];
}

export interface ServiceCatalogAssessment {
  required?: boolean;
  defaultType?: AssessmentMethod;
  onlineExamId?: string | null;
  requiredSkills?: string[];
  criteria?: string[];
}

export interface ServiceCatalogPricing {
  minPrice?: number;
  currency?: 'EGP';
  unit?: PricingUnit;
  estimatedDurationMinutes?: number | null;
  deliveryType?: DeliveryType;
  bookingInstructionsAr?: string;
  bookingInstructionsEn?: string;
}

export interface ServiceCatalogEligibility {
  minRating?: number;
  maxRating?: number;
}

export interface ServiceCatalogCoverage {
  governorates?: string[];
  notesAr?: string;
  notesEn?: string;
}

/** v2 price range still mirrored by the backend; prefer `pricing.minPrice` / `minPrice`. */
export interface ServiceCatalogPriceReference {
  min?: number; // EGP
  max?: number; // EGP
  currency?: 'EGP';
}

/** Legacy checklist item shape still used by the service-access detail payload. */
export interface ServiceCatalogPracticalChecklistItem {
  item: string;
  required: boolean;
}

/** Legacy labelled duration option still used by the service-access detail payload. */
export interface ServiceCatalogDurationOption {
  minutes: number;
  labelAr: string;
  labelEn: string;
}

export interface ServiceCatalogOnlineExamSummary {
  id: string;
  title: string;
  status: string;
  durationMinutes: number;
  passingScore: number;
  questionsCount: number;
}

export interface ServiceCatalogItem {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  categoryId: string | null;
  category: ServiceCategoryRef | null;
  shortDescriptionAr?: string;
  shortDescriptionEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  imageUrl?: string;
  icon?: string;
  displayOrder?: number;
  professionIds: string[];
  professions: ServiceCatalogProfession[];
  requirementsDetail: ServiceCatalogRequirementsDetail | null;
  requirements?: string[];
  assessment: ServiceCatalogAssessment;
  practicalChecklist: string[];
  pricing: ServiceCatalogPricing | null;
  durationOptions: number[];
  priceReference: ServiceCatalogPriceReference | null;
  eligibility: ServiceCatalogEligibility | null;
  coverage: ServiceCatalogCoverage | null;
  status: ServiceCatalogStatus;
  isActive: boolean;
  isFeatured: boolean;
  publishAt?: string | null;
  visibility?: CatalogVisibility | null;
  archivedAt?: string | null;
  isLive: boolean;
  /** Effective minimum price derived by the backend (pricing.minPrice ?? priceReference.min ?? 0). */
  minPrice: number;
  approvedProvidersCount: number;
  openApplicationsCount: number;
  createdAt: string;
  updatedAt: string;
  onlineExam?: ServiceCatalogOnlineExamSummary | null;
  /** Present on the detail endpoint: what still blocks publishing. */
  publishProblems?: string[];
}

export interface ServiceCatalogListParams {
  page?: number;
  limit?: number;
  status?: ServiceCatalogStatus | 'all';
  isActive?: 'true' | 'false';
  categoryId?: string;
  professionId?: string;
  assessmentType?: CatalogAssessmentFilter;
  featured?: 'true' | 'false';
  q?: string;
}

export interface ServiceCatalogListResponse {
  catalogItems: ServiceCatalogItem[];
  total: number;
  page: number;
}

/** Fields accepted by POST/PATCH /service-catalog (`code` is create-only and never changes). */
export interface ServiceCatalogWriteRequest {
  nameAr: string;
  nameEn: string;
  categoryId?: string | null;
  shortDescriptionAr?: string;
  shortDescriptionEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  imageUrl?: string;
  icon?: string;
  displayOrder?: number;
  professionIds: string[];
  requirementsDetail?: ServiceCatalogRequirementsDetail | null;
  requirements?: string[];
  assessment?: ServiceCatalogAssessment;
  practicalChecklist?: string[];
  pricing?: ServiceCatalogPricing | null;
  durationOptions?: number[];
  priceReference?: ServiceCatalogPriceReference | null;
  eligibility?: ServiceCatalogEligibility | null;
  coverage?: ServiceCatalogCoverage | null;
  status?: 'draft' | 'published';
  isActive?: boolean;
  isFeatured?: boolean;
  publishAt?: string | null;
  visibility?: CatalogVisibility;
}

export interface ServiceCatalogCreateRequest extends ServiceCatalogWriteRequest {
  /** Optional: when omitted the backend generates a unique code and returns it. */
  code?: string;
}

export type ServiceCatalogUpdateRequest = Partial<ServiceCatalogWriteRequest>;

// ============================================================
// Service Categories (v3)
// ============================================================

export interface ServiceCategory {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  icon?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  /** Number of catalog services currently attached to this category. */
  servicesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceCategoryListParams {
  active?: 'true' | 'false' | 'all';
}

export interface ServiceCategoryWriteRequest {
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  icon?: string;
  imageUrl?: string;
  displayOrder?: number;
  isActive?: boolean;
}

export interface ServiceCategoryCreateRequest extends ServiceCategoryWriteRequest {
  code: string;
}

export type ServiceCategoryUpdateRequest = Partial<ServiceCategoryWriteRequest>;

// ============================================================
// Online Exams (reference list used by the assessment section)
// ============================================================

export interface OnlineExamListParams {
  page?: number;
  limit?: number;
  status?: 'draft' | 'published' | 'archived' | 'all';
  catalogId?: string;
  categoryId?: string;
  sortBy?: 'updatedAt' | 'createdAt' | 'title';
  sortOrder?: 'asc' | 'desc';
  q?: string;
}

export interface OnlineExamStatsSummary {
  totalExams: number;
  publishedExams: number;
  draftExams: number;
  archivedExams: number;
  assignedExams: number;
  totalAttempts: number;
  awaitingGrading: number;
}

export interface OnlineExamSummary {
  id: string;
  code?: string | null;
  title: string;
  titleEn?: string;
  titleAr?: string;
  status: string;
  durationMinutes: number;
  passingScore: number;
  questionsCount: number;
}

/** The exam list row: the reference summary plus the builder fields the list also carries. */
export interface OnlineExamListItem extends OnlineExamSummary {
  catalogId: string | null;
  catalog: { id: string; code: string; nameAr: string; nameEn: string } | null;
  categoryId?: string | null;
  category?: { id: string; code: string; nameAr: string; nameEn: string } | null;
  descriptionEn?: string;
  descriptionAr?: string;
  instructions?: string;
  instructionsEn?: string;
  instructionsAr?: string;
  maxAttempts?: number;
  randomizeQuestions?: boolean;
  randomizeAnswers?: boolean;
  showResultsPolicy?: 'immediate' | 'after_review';
  showCorrectAnswersAfterGrading?: boolean;
  timezone?: string;
  startAt?: string | null;
  endAt?: string | null;
  publishedAt?: string | null;
  totalPoints?: number;
  attemptsCount?: number;
  pendingGradingCount?: number;
  assignedCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface OnlineExamListResponse {
  exams: OnlineExamListItem[];
  summary?: OnlineExamStatsSummary;
  total: number;
  page: number;
}

// Service Cards types (read-only monitor)
export interface ServiceCardProvider {
  id: string;
  fullName: string;
}

export interface ServiceCardCatalog {
  id: string;
  code: string;
}

export interface ServiceCard {
  id: string;
  titleAr: string;
  titleEn: string;
  status: 'draft' | 'published' | 'unpublished';
  price: number | null; // EGP
  durationMinutes: number | null;
  publishedAt: string | null;
  provider: ServiceCardProvider | null;
  catalog: ServiceCardCatalog | null;
  createdAt: string;
}

export interface ServiceCardListParams {
  page?: number;
  limit?: number;
  status?: 'draft' | 'published' | 'unpublished' | 'all';
  catalogId?: string;
  providerId?: string;
}

export interface ServiceCardListResponse {
  cards: ServiceCard[];
  total: number;
  page: number;
}

/**
 * Normalized result returned by service action handlers (RTK Query `.unwrap()` wrappers).
 * Handlers resolve to either a success payload or a failure with a message.
 */
export interface ServiceActionResult {
  success: boolean;
  error?: string;
}

// ============================================================
// Service Applications (v3) — mirrors the Admin API serviceApplicationService:
//   list:   { data: { applications, summary } }
//   detail: { data: <detail> }  (every action answers the same detail)
// ============================================================

export type ServiceApplicationStatus =
  | 'draft'
  | 'new'
  | 'submitted'
  | 'under_review'
  | 'action_required'
  | 'resubmitted_pending_review'
  | 'requirements_incomplete'
  | 'assessment_pending'
  | 'assessment_scheduled'
  | 'assessment_in_progress'
  | 'passed'
  | 'failed'
  | 'approved'
  | 'rejected'
  | 'revoked';

/** Assessment method the application uses (the service default or an admin override). */
export type ApplicationAssessmentType = 'practical' | 'online' | 'none';
export type ApplicationAssessmentStatus = 'not_required' | 'pending' | 'scheduled' | 'in_progress' | 'completed';
export type ApplicationAssessmentResult = 'pending' | 'passed' | 'failed';
export type RequirementsStatus = 'pending' | 'met' | 'incomplete';

/** The buttons the backend says are allowed right now (`detail.actions`). */
export type ServiceApplicationAction =
  | 'start_review'
  | 'approve_requirements'
  | 'request_info'
  | 'set_assessment'
  | 'schedule_practical'
  | 'reschedule_practical'
  | 'assign_online'
  | 'start_practical'
  | 'record_result'
  | 'cancel_practical'
  | 'allow_retake'
  | 'approve'
  | 'reject'
  | 'revoke';

export interface StaffRef {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface ServiceApplicationHistoryEntry {
  status: string;
  at: string;
  actor: 'provider' | 'admin' | 'system';
  by?: string | null;
  note?: string | null;
  meta?: Record<string, unknown> | null;
}

export interface ServiceApplicationInternalNote {
  id: string;
  note: string;
  createdAt: string;
  createdBy: StaffRef | null;
}

export interface ServiceApplicationAssessment {
  type: ApplicationAssessmentType | null;
  catalogType?: ApplicationAssessmentType;
  overridden?: boolean;
  status: ApplicationAssessmentStatus | null;
  result: ApplicationAssessmentResult | null;
  scorePercent?: number | null;
  availableFrom?: string | null;
  availableUntil?: string | null;
  maxAttempts?: number | null;
  retakeCount?: number;
}

export interface ServiceApplicationListProvider {
  id: string;
  fullName: string;
  photoUrl: string | null;
  isApproved: boolean;
  yearsOfExperience: number | null;
  profession: { id: string; code: string; nameAr: string; nameEn: string } | null;
}

export interface ServiceApplicationDocumentsSummary {
  total: number;
  totalAll?: number;
  approved: number;
  pending: number;
  pendingReview?: number;
  resubmitted?: number;
  rejected: number;
  missing: number;
  allApproved?: boolean;
  optionalRejected?: number;
}

export interface ServiceApplicationListItem {
  id: string;
  status: ServiceApplicationStatus;
  requestedAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  reviewStartedAt?: string | null;
  documentsApprovedAt?: string | null;
  approvedAt?: string | null;
  failedAt?: string | null;
  provider: ServiceApplicationListProvider | null;
  service: { id: string; code: string; nameAr: string; nameEn: string } | null;
  category: { id: string; code: string; nameAr: string; nameEn: string } | null;
  documentsSummary: ServiceApplicationDocumentsSummary;
  requirementsStatus: RequirementsStatus;
  assessment: {
    type: ApplicationAssessmentType | null;
    overridden: boolean;
    status: ApplicationAssessmentStatus | null;
    result: ApplicationAssessmentResult | null;
    scorePercent: number | null;
    scheduledAt: string | null;
    examId?: string | null;
    examType?: 'online' | 'offline' | null;
    examStatus?: string | null;
    meetingPlatform?: string | null;
    meetingUrl?: string | null;
    locationName?: string | null;
    location?: string | null;
  };
  finalApproval: 'pending' | 'approved' | 'failed' | 'rejected' | 'revoked';
}

export interface ServiceApplicationSummary {
  total: number;
  submitted: number;
  under_review: number;
  action_required?: number;
  resubmitted_pending_review?: number;
  requirements_incomplete: number;
  assessment_pending: number;
  assessment_scheduled: number;
  assessment_in_progress: number;
  passed: number;
  failed: number;
  approved: number;
  rejected: number;
  revoked: number;
  needs_scheduling?: number;
  scheduled?: number;
  completed?: number;
}

export type ServiceApplicationDocStatusFilter =
  | 'all'
  | 'missing'
  | 'pending'
  | 'pending_review'
  | 'accepted'
  | 'approved'
  | 'rejected'
  | 'replacement_required'
  | 'resubmitted'
  | 'resubmitted_pending_review';

export interface ServiceApplicationListParams {
  page?: number;
  limit?: number;
  status?: ServiceApplicationStatus | 'open' | 'all' | 'needs_scheduling' | 'scheduled' | 'completed';
  docStatus?: ServiceApplicationDocStatusFilter;
  catalogId?: string;
  categoryId?: string;
  providerId?: string;
  professionId?: string;
  assessmentType?: ApplicationAssessmentType;
  assessmentStatus?: ApplicationAssessmentStatus;
  from?: string;
  to?: string;
  sortBy?: 'requestedAt' | 'updatedAt' | 'status';
  sortOrder?: 'asc' | 'desc';
  q?: string;
}

export interface ServiceApplicationListResponse {
  applications: ServiceApplicationListItem[];
  summary?: ServiceApplicationSummary;
  results: number;
  total: number;
  page: number;
}

export interface ServiceApplicationEducationEntry {
  degree?: string;
  institution?: string;
  graduationYear?: number;
  year?: number;
}

export interface ServiceApplicationCertificationEntry {
  name?: string;
  issuer?: string;
  year?: number;
}

export interface ServiceApplicationApprovedServiceRef {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  approvedAt: string | null;
}

export interface ServiceApplicationDetailProvider {
  id: string;
  fullName: string;
  photoUrl: string | null;
  bio: string | null;
  yearsOfExperience: number | null;
  education: (string | ServiceApplicationEducationEntry)[];
  certifications: (string | ServiceApplicationCertificationEntry)[];
  serviceArea: { governorates?: string[]; radiusKm?: number } | { governorate?: string; city?: string }[] | null;
  ratingAvg: number | null;
  ratingCount: number;
  isApproved: boolean;
  generalApplication: { id: string; status: string } | null;
  profession: { id: string; code: string; nameAr: string; nameEn: string } | null;
  approvedServices: ServiceApplicationApprovedServiceRef[];
}

export interface ServiceApplicationDetailService {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  shortDescriptionAr?: string | null;
  shortDescriptionEn?: string | null;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  category: { id: string; code: string; nameAr: string; nameEn: string } | null;
  coverage: ServiceCatalogCoverage | null;
  pricing: ServiceCatalogPricing | null;
  status: ServiceCatalogStatus;
  requirementsDetail: ServiceCatalogRequirementsDetail | null;
  requirements: string[];
  practicalChecklist: string[];
  assessment: ServiceCatalogAssessment;
}

export interface ServiceRequirementCheck {
  key: string;
  met: boolean;
  required?: number | null;
  actual?: number | null;
}

export interface ServiceApplicationServiceDocumentHistoryItem {
  id: string;
  version?: number;
  isActiveVersion?: boolean;
  fileName: string;
  status: string;
  uploadedAt: string;
  expiresAt?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: StaffRef | null;
  rejectionReason?: string | null;
}

export interface ServiceApplicationServiceDocument {
  advisory?: import("@/features/providers/types").DocumentAdvisory | null;
  key: string;
  nameAr: string;
  nameEn: string;
  description?: string | null;
  acceptedFormats?: string[];
  maxSizeMb?: number;
  expiryRequired?: boolean;
  required: boolean;
  state: 'missing' | 'pending' | 'approved' | 'rejected' | 'resubmitted_pending_review';
  rawStatus?: string | null;
  version?: number;
  replacementRequired?: boolean;
  latestDocumentId?: string | null;
  fileName?: string | null;
  uploadedAt?: string | null;
  expiresAt?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: StaffRef | null;
  rejectionReason?: string | null;
  documentIds: string[];
  history?: ServiceApplicationServiceDocumentHistoryItem[];
}

export interface ServiceApplicationUploadedDocument {
  id: string;
  serviceAccessId?: string | null;
  version?: number;
  isActiveVersion?: boolean;
  documentType: string;
  requirementKey: string | null;
  label: string;
  fileName: string;
  status: 'pending' | 'approved' | 'rejected' | 'resubmitted_pending_review' | 'pending_review' | 'accepted' | 'replacement_required';
  rejectionReason: string | null;
  expiresAt: string | null;
  reviewedAt: string | null;
  reviewedBy: StaffRef | null;
  applicationId: string | null;
  createdAt: string;
}

export interface ServiceDocumentDownloadUrl {
  url: string;
  provider: 'r2' | 'external' | string;
  expiresIn: number | null;
  fileName: string | null;
  documentType: string;
}

export interface PracticalExamRescheduleHistoryEntry {
  examType: 'online' | 'offline';
  scheduledAt: string;
  durationMinutes?: number | null;
  timezone?: string;
  meetingPlatform?: string | null;
  meetingUrl?: string | null;
  locationName?: string | null;
  location?: string | null;
  governorate?: string | null;
  locationDetails?: string | null;
  description?: string | null;
  rescheduledAt: string;
  rescheduledBy?: StaffRef | null;
  reason?: string | null;
}

export interface ServiceApplicationPracticalExam {
  id: string;
  title: string | null;
  examType: 'online' | 'offline';
  scheduledAt: string | null;
  durationMinutes: number | null;
  timezone?: string;
  meetingPlatform?: string | null;
  meetingUrl: string | null;
  locationName?: string | null;
  location: string | null;
  governorate?: string | null;
  locationDetails?: string | null;
  description: string | null;
  instructions?: string | null;
  examinerName: string | null;
  evaluatorName?: string | null;
  requiredSkills: string[];
  criteria: string[];
  checklist: { item: string; maxScore: number; passed: boolean | null; score: number | null; note?: string | null }[];
  status: 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'rescheduled' | 'absent';
  result: 'pending' | 'passed' | 'failed' | 'absent';
  overallScore: number | null;
  feedback: string | null;
  notes: string | null;
  completedAt?: string | null;
  confirmedAt: string | null;
  resultRecordedAt?: string | null;
  resultRecordedBy?: StaffRef | null;
  reschedulingHistory?: PracticalExamRescheduleHistoryEntry[];
  rescheduleRequest: {
    status: 'pending' | 'approved' | 'declined';
    reason?: string | null;
    requestedAt?: string | null;
    proposedAt?: string[];
    decidedAt?: string | null;
    decisionNote?: string | null;
  } | null;
  reviewedBy: StaffRef | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceApplicationOnlineExamRef {
  id: string;
  code?: string | null;
  title: string;
  titleEn?: string;
  titleAr?: string;
  status: string;
  durationMinutes: number;
  passingScore: number;
  maxAttempts: number;
  showResultsPolicy?: 'immediate' | 'after_review';
  timezone?: string;
  questionsCount: number;
  totalPoints: number;
}

export interface ServiceApplicationAttempt {
  id: string;
  attemptNumber: number;
  status: 'in_progress' | 'submitted' | 'graded' | 'expired';
  isExpired?: boolean;
  resultsReleased?: boolean;
  startedAt: string;
  submittedAt: string | null;
  gradedAt: string | null;
  scorePercent: number | null;
  passed: boolean | null;
  needsGrading: boolean;
}

export interface ServiceApplicationInfoRequest {
  message: string;
  requestedAt: string;
  requestedBy: string;
  response?: string | null;
  respondedAt?: string | null;
}

export interface ServiceApplicationDetail {
  application: {
    id: string;
    status: ServiceApplicationStatus;
    rawStatus: string;
    requestedAt: string;
    providerNote: string | null;
    requirementsStatus: RequirementsStatus;
    requirementsNote: string | null;
    infoRequest: ServiceApplicationInfoRequest | null;
    internalNotes: ServiceApplicationInternalNote[];
    assessment: ServiceApplicationAssessment;
    reviewedAt: string | null;
    reviewedBy: StaffRef | null;
    reviewStartedAt?: string | null;
    reviewStartedBy?: StaffRef | null;
    documentsApprovedAt?: string | null;
    documentsApprovedBy?: StaffRef | null;
    approvedAt: string | null;
    failedAt?: string | null;
    resultRecordedAt?: string | null;
    resultRecordedBy?: StaffRef | null;
    rejectionReason: string | null;
    revokedAt: string | null;
    revokedBy: StaffRef | null;
    revocationReason: string | null;
    history: ServiceApplicationHistoryEntry[];
    createdAt: string;
    updatedAt: string;
  };
  provider: ServiceApplicationDetailProvider | null;
  service: ServiceApplicationDetailService | null;
  requirementChecks: ServiceRequirementCheck[];
  serviceDocuments: ServiceApplicationServiceDocument[];
  documents: ServiceApplicationUploadedDocument[];
  practicalExams: ServiceApplicationPracticalExam[];
  onlineExam: ServiceApplicationOnlineExamRef | null;
  attempts: ServiceApplicationAttempt[];
  blockers: string[];
  readyToApprove: boolean;
  actions: ServiceApplicationAction[];
}

// ---- Service Application action requests ----

export interface ApproveRequirementsRequest {
  note?: string;
}
export interface RequestInfoRequest {
  message: string;
}
export interface SetAssessmentRequest {
  type: ApplicationAssessmentType;
  note?: string;
}
export interface AssignOnlineExamRequest {
  examId: string;
  availableFrom?: string;
  availableUntil?: string;
  maxAttempts?: number;
  timezone?: string;
  assignmentNote?: string;
}
export interface AllowRetakeRequest {
  note?: string;
  maxAttempts?: number;
}
export interface RejectApplicationRequest {
  rejectionReason: string;
}
export interface RejectServiceDocumentRequest {
  rejectionReason: string;
}
export interface AddInternalNoteRequest {
  note: string;
}
export interface RevokeApplicationRequest {
  revocationReason: string;
  currentPassword: string;
}

/** Schedule / update a practical exam (POST and PATCH share the body). */
export interface SchedulePracticalRequest {
  examType: 'online' | 'offline';
  scheduledAt: string;
  durationMinutes?: number;
  timezone?: string;
  meetingPlatform?: string;
  meetingUrl?: string;
  locationName?: string;
  location?: string;
  governorate?: string;
  locationDetails?: string;
  description?: string;
  instructions?: string;
  title?: string;
  rescheduleReason?: string;
  checklist?: { item: string; maxScore?: number }[];
  requiredSkills?: string[];
  criteria?: string[];
  notes?: string;
}

export interface RecordPracticalResultRequest {
  result: 'passed' | 'failed' | 'absent';
  checklist?: { passed?: boolean; score?: number; note?: string }[];
  overallScore?: number;
  evaluationNotes?: string;
  rejectionReason?: string;
  feedback?: string;
  evaluatorName?: string;
  notes?: string;
}

export interface ReviewRescheduleRequest {
  decision: 'approved' | 'declined';
  scheduledAt?: string;
  note?: string;
}

// ============================================================
// Online exams (v3 builder) — endpoints answer { data: { exam } }
// ============================================================

export type OnlineExamStatus = 'draft' | 'published' | 'archived';
export type OnlineQuestionType = 'mcq' | 'multi_select' | 'true_false' | 'short_answer' | 'essay';
export type ShowResultsPolicy = 'immediate' | 'after_review';

export interface OnlineExamQuestionOption {
  id?: string;
  text: string;
  textEn?: string;
  textAr?: string;
}

export interface OnlineExamQuestion {
  id?: string;
  type: OnlineQuestionType;
  text: string;
  textEn?: string;
  textAr?: string;
  explanationEn?: string;
  explanationAr?: string;
  isRequired?: boolean;
  bankQuestionId?: string | null;
  points: number;
  options?: OnlineExamQuestionOption[];
  /** Builder-only: the index of the correct option (mcq). */
  correctOptionIndex?: number;
  /** Builder-only: indices of the correct options (multi_select). */
  correctOptionIndices?: number[];
  /** Builder-only: the correct answer (true_false). */
  correctBoolean?: boolean;
}

export interface OnlineExamDetail {
  id: string;
  code?: string | null;
  title: string;
  titleEn?: string;
  titleAr?: string;
  descriptionEn?: string;
  descriptionAr?: string;
  categoryId?: string | null;
  category?: { id: string; code: string; nameAr: string; nameEn: string } | null;
  catalogId: string | null;
  catalog: { id: string; code: string; nameAr: string; nameEn: string } | null;
  instructions: string;
  instructionsEn?: string;
  instructionsAr?: string;
  durationMinutes: number;
  passingScore: number;
  maxAttempts: number;
  randomizeQuestions?: boolean;
  randomizeAnswers?: boolean;
  showResultsPolicy?: ShowResultsPolicy;
  showCorrectAnswersAfterGrading?: boolean;
  timezone?: string;
  startAt: string | null;
  endAt: string | null;
  status: OnlineExamStatus;
  publishedAt: string | null;
  questionsCount: number;
  totalPoints: number;
  questions: OnlineExamQuestion[];
  attemptsCount?: number;
  pendingGradingCount?: number;
  assignedCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface OnlineExamWriteRequest {
  title?: string;
  titleEn?: string;
  titleAr?: string;
  descriptionEn?: string;
  descriptionAr?: string;
  categoryId?: string | null;
  catalogId?: string | null;
  instructions?: string;
  instructionsEn?: string;
  instructionsAr?: string;
  durationMinutes: number;
  passingScore: number;
  maxAttempts?: number;
  randomizeQuestions?: boolean;
  randomizeAnswers?: boolean;
  showResultsPolicy?: ShowResultsPolicy;
  showCorrectAnswersAfterGrading?: boolean;
  timezone?: string;
  startAt?: string | null;
  endAt?: string | null;
  questions?: OnlineExamQuestion[];
}

export type OnlineExamUpdateRequest = Partial<OnlineExamWriteRequest>;

// ============================================================
// Question Bank
// ============================================================

export interface QuestionBankEntry extends OnlineExamQuestion {
  id: string;
  code: string | null;
  categoryId: string | null;
  category: { id: string; code: string; nameAr: string; nameEn: string } | null;
  tags: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionBankListParams {
  page?: number;
  limit?: number;
  categoryId?: string;
  type?: OnlineQuestionType;
  tag?: string;
  q?: string;
  isActive?: 'true' | 'false' | 'all';
}

export interface QuestionBankListResponse {
  questions: QuestionBankEntry[];
  total: number;
  page: number;
}

export interface QuestionBankWriteRequest extends OnlineExamQuestion {
  categoryId?: string | null;
  tags?: string[];
}

// ============================================================
// Exam attempts (grading & history)
// ============================================================

export interface ExamAttemptStatsSummary {
  totalAttempts: number;
  awaitingGrading: number;
  pendingRelease: number;
  graded: number;
  passed: number;
  failed: number;
  inProgress: number;
  expired: number;
}

export interface ExamAttemptListItem {
  id: string;
  examId: string;
  serviceAccessId: string;
  applicationStatus?: ServiceApplicationStatus | null;
  attemptNumber: number;
  status: 'in_progress' | 'submitted' | 'graded' | 'expired';
  isExpired?: boolean;
  resultsReleased?: boolean;
  releasedAt?: string | null;
  graderNotes?: string;
  startedAt: string;
  expiresAt: string | null;
  submittedAt: string | null;
  gradedAt: string | null;
  autoPoints: number | null;
  manualPoints: number | null;
  totalPoints: number | null;
  scorePercent: number | null;
  passed: boolean | null;
  needsGrading: boolean;
  exam: {
    id: string;
    code?: string | null;
    title: string;
    titleEn?: string;
    titleAr?: string;
    passingScore: number;
    showResultsPolicy?: ShowResultsPolicy;
  } | null;
  provider: { id: string; fullName: string; photoUrl: string | null } | null;
  service: { id: string; code?: string | null; nameAr: string; nameEn: string } | null;
}

export interface ExamAttemptListParams {
  page?: number;
  limit?: number;
  status?: 'all' | 'in_progress' | 'submitted' | 'graded' | 'expired';
  mode?: 'grading' | 'previous' | 'all';
  examId?: string;
  serviceAccessId?: string;
  q?: string;
}

export interface ExamAttemptListResponse {
  attempts: ExamAttemptListItem[];
  summary?: ExamAttemptStatsSummary;
  total: number;
  page: number;
}

export interface ExamAttemptQuestion extends OnlineExamQuestion {
  answer: {
    optionId: string | null;
    selectedOptionIds?: string[];
    boolValue: boolean | null;
    text: string;
    isCorrect?: boolean | null;
    pointsAwarded: number | null;
    maxPoints: number;
    needsManualGrading?: boolean;
    feedback: string;
  } | null;
}

export interface ExamAttemptDetail extends ExamAttemptListItem {
  maxAttempts?: number;
  retakeCount?: number;
  questions: ExamAttemptQuestion[];
}

export interface GradeAttemptRequest {
  grades: { questionId: string; points: number; feedback?: string }[];
  graderNotes?: string;
  draft?: boolean;
  releaseResult?: boolean;
}