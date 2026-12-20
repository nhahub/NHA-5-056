/**
 * src/features/providers/types/index.ts
 * ------------------------------------------------------------------
 * TypeScript types matching backend contracts for provider applications.
 * Aligned with admin API providerApplicationService & assessmentValidator.
 */

export type ProviderApplicationStatus =
  | 'submitted'
  | 'under_review'
  | 'interview_required'
  | 'approved'
  | 'rejected';

export type DocumentStatus = 'pending' | 'approved' | 'rejected';

export type InterviewType = 'online' | 'offline';
export type ExamType = 'online' | 'offline';

export type AssessmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'rescheduled' | 'absent';
export type AssessmentResult = 'pending' | 'passed' | 'failed' | 'absent';

export type VerificationState = 'verified' | 'pending' | 'rejected' | 'not_required';
export type RequiredDocumentState = 'approved' | 'pending' | 'rejected' | 'missing';

export interface ProviderApplicationVerification {
  identity: VerificationState;
  license: VerificationState;
  experience: VerificationState;
  interview?: VerificationState;
}

export interface ProviderRequiredDocument {
  documentType: string;
  /** Arabic name of the document, as the provider app shows it. */
  label: string;
  /** English name of the document, as the provider app shows it. */
  labelEn?: string;
  state: RequiredDocumentState;
}

export interface ProviderUserSummary {
  id?: string;
  phone?: string | null;
  email?: string | null;
  phoneVerified?: boolean;
  isActive?: boolean;
}

export interface ProviderSummary {
  id: string;
  fullName: string | null;
  photoUrl?: string | null;
  professionId?: string | null;
  userId?: ProviderUserSummary | null;
}

export interface ProviderEducation {
  degree: string;
  institution: string;
  year?: number;
}

export interface ProviderCertification {
  name: string;
  issuer: string;
  year?: number;
}

export interface ProviderWeeklySlot {
  day: number;
  from: string;
  to: string;
}

export interface ProviderProfile {
  id: string;
  professionId: string | null;
  fullName: string | null;
  photoUrl?: string | null;
  bio: string;
  yearsOfExperience: number;
  education: ProviderEducation[];
  certifications: ProviderCertification[];
  serviceArea: {
    governorates: string[];
    radiusKm: number;
  };
  availability: {
    weeklySlots: ProviderWeeklySlot[];
  };
  createdAt: string;
  updatedAt: string;
}

export interface ProfessionSummary {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiredDocumentTypes?: string[];
  documentRequirements?: { key: string; nameAr: string; nameEn: string }[];
  verification?: {
    interviewRequired?: boolean;
    documentReviewRequired?: boolean;
    interviewMode?: string;
    interviewDurationMinutes?: number;
    instructions?: string;
  } | null;
}

export interface StaffActorSummary {
  id: string;
  name: string;
  email?: string;
  role?: string;
}

export interface DocumentAdvisory {
  state: 'queued' | 'processing' | 'completed' | 'unavailable' | 'stale';
  checks?: Record<string, 'pass' | 'review' | 'unavailable' | 'not_checked'>;
  suggestedKey?: string | null;
  finishedAt?: string | null;
}

export interface ProviderApplicationDocument {
  advisory?: DocumentAdvisory | null;
  isActiveVersion?: boolean;
  id: string;
  documentType: string;
  /** The provider type's requirement this file answers (the key the provider app uploads under). */
  requirementKey?: string | null;
  /** Arabic and English names of that requirement, as the provider app shows them. */
  label?: string;
  labelEn?: string;
  fileUrl: string;
  fileName?: string | null;
  status: DocumentStatus;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: StaffActorSummary | string | null;
  createdAt: string;
  updatedAt?: string;
}

/**
 * Short-lived, backend-generated download target for one document. `url` is a temporary presigned URL
 * (or, for legacy local files, an absolute URL). The frontend must never build this itself.
 */
export interface DocumentDownloadUrl {
  url: string;
  provider: 'r2' | 'external' | string;
  expiresIn: number | null;
  fileName?: string | null;
  documentType?: string;
}

export interface ProviderApplicationInterview {
  id: string;
  interviewType: InterviewType;
  scheduledAt: string;
  meetingUrl?: string | null;
  location?: string | null;
  notes?: string | null;
  outcomeNotes?: string | null;
  status: AssessmentStatus;
  result?: AssessmentResult;
  conductedAt?: string | null;
  conductedBy?: StaffActorSummary | string | null;
  rescheduledTo?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface ProviderApplicationExam {
  id: string;
  examType: ExamType;
  scheduledAt: string;
  meetingUrl?: string | null;
  location?: string | null;
  notes?: string | null;
  outcomeNotes?: string | null;
  status: AssessmentStatus;
  result?: AssessmentResult;
  conductedAt?: string | null;
  conductedBy?: StaffActorSummary | string | null;
  rescheduledTo?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface ProviderServiceAccessSummary {
  id: string;
  status: string;
  catalogId?: { id: string; code?: string; nameAr?: string; nameEn?: string } | string | null;
  createdAt?: string;
}

export interface ProviderApplication {
  id: string;
  providerId: ProviderSummary | string | null;
  professionId: ProfessionSummary | string | null;
  status: ProviderApplicationStatus;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: StaffActorSummary | string | null;
  rejectionReason?: string | null;
  verification?: ProviderApplicationVerification;
  interviewRequired?: boolean;
  interviewPassed?: boolean;
  readyToApprove?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ProviderApplicationListParams {
  status?: ProviderApplicationStatus;
  professionId?: string;
  page?: number;
  limit?: number;
}

/** URL-backed queue state. Search is intentionally client-side and page-local. */
export interface ProviderApplicationFilters extends ProviderApplicationListParams {
  search?: string;
}

export interface ProviderApplicationListResponse {
  applications: ProviderApplication[];
  total: number;
  page: number;
  results: number;
}

export interface ScheduleAssessmentRequest {
  interviewType?: InterviewType;
  examType?: ExamType;
  scheduledAt: string;
  meetingUrl?: string;
  location?: string;
  notes?: string;
}

export interface UpdateAssessmentRequest {
  status?: 'completed' | 'cancelled';
  result?: 'passed' | 'failed';
  notes?: string;
  outcomeNotes?: string;
  interviewType?: InterviewType;
  examType?: ExamType;
  scheduledAt?: string;
  meetingUrl?: string;
  location?: string;
}

export interface RejectApplicationRequest {
  rejectionReason: string;
}

export interface RejectDocumentRequest {
  rejectionReason: string;
}

export interface ProviderApplicationDetailResponse {
  documentAiUnavailable?: boolean;
  identityAi?: { state: string; recommendation?: string; checks?: Record<string, string>; selfieAvailable?: boolean } | null;
  application: ProviderApplication;
  provider: ProviderProfile | null;
  profession: ProfessionSummary | null;
  requiredDocuments: ProviderRequiredDocument[];
  verification: ProviderApplicationVerification;
  interviewRequired?: boolean;
  interviewPassed?: boolean;
  blockers: string[];
  documents: ProviderApplicationDocument[];
  interviews: ProviderApplicationInterview[];
  practicalExams: ProviderApplicationExam[];
  serviceAccesses?: ProviderServiceAccessSummary[];
  serviceAccessCounts?: Record<string, number>;
}

export function getApplicationProviderName(app: ProviderApplication): string {
  if (app.providerId && typeof app.providerId === 'object') {
    return app.providerId.fullName || 'Unnamed Provider';
  }
  return 'Unnamed Provider';
}

export function getApplicationProviderContact(app: ProviderApplication): {
  email: string | null;
  phone: string | null;
} {
  if (app.providerId && typeof app.providerId === 'object' && app.providerId.userId) {
    return {
      email: app.providerId.userId.email ?? null,
      phone: app.providerId.userId.phone ?? null,
    };
  }
  return { email: null, phone: null };
}

export function getApplicationProfessionId(app: ProviderApplication): string | null {
  if (!app.professionId) return null;
  if (typeof app.professionId === 'string') return app.professionId;
  return app.professionId.id;
}
