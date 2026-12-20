/**
 * src/features/patients/types/index.ts
 * ------------------------------------------------------------------
 * TypeScript types for patients module matching backend contracts exactly.
 */

export type PatientIdentityStatus = 'none' | 'pending' | 'verified' | 'rejected';
export type PatientGender = 'male' | 'female' | 'other' | null;

export interface PatientUser {
  phoneMasked: string;
  isActive: boolean;
}

export interface PatientListItem {
  id: string;
  /** The verified name (as on the ID card once identity is approved). */
  fullName: string | null;
  /** The name the patient chose for the site; free to change. */
  displayName?: string | null;
  /** Short-lived staff-authorized photo URL. Never an object key. */
  photoUrl?: string | null;
  gender: PatientGender;
  governorate: string | null;
  identityStatus: PatientIdentityStatus;
  createdAt: string;
  user: PatientUser | null;
}

export interface PatientDetail extends PatientListItem {
  dateOfBirth: string | null;
  location: {
    governorate: string | null;
    area: string | null;
  };
  /** A short-lived link to the patient's photo (private storage), or null */
  photoUrl: string | null;
  preferredLanguage: 'ar' | 'en' | null;
  emergencyContact: { name: string; relation: string | null; phoneMasked: string | null } | null;
  /** Whether a medical section exists; its content is a separate, audited read that needs the 'medical' permission */
  medical: { provided: boolean; updatedAt: string | null; canView: boolean };
  verifications: VerificationSummary[];
}

export type MobilityLevel = 'independent' | 'needs_help' | 'wheelchair' | 'bedridden';

/** GET /patients/:id/medical (staff with 'medical' only; every read is audited) */
export interface PatientMedical {
  careNeeds: { code: string; nameAr: string; nameEn: string }[];
  conditions: string[];
  chronicDiseases: string[];
  currentProblems: string;
  specialCareNeeds: string;
  surgeries: string[];
  allergies: string[];
  medications: string[];
  mobility: { level: MobilityLevel | null; notes: string };
  notes: string;
  none: { allergies: boolean; medications: boolean; chronicDiseases: boolean; surgeries: boolean };
  shareWithProviders: boolean;
  updatedAt: string | null;
  /** 'reviewed' only while the content is exactly what a medical reviewer vouched for */
  source: 'patient' | 'reviewed';
  review: { at: string | null; byName: string | null; note: string | null; current: boolean } | null;
}

export interface PatientMedicalResponse {
  provided: boolean;
  medical: PatientMedical | null;
}

export interface PatientAccountRequest {
  active: boolean;
  reason: string;
}

export interface VerificationSummary {
  id: string;
  status: 'pending' | 'verified' | 'rejected';
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

export interface PatientListParams {
  page?: number;
  limit?: number;
  identityStatus?: PatientIdentityStatus | 'all';
  search?: string;
}

export interface PatientListResponse {
  patients: PatientListItem[];
  total: number;
  page: number;
}

export interface PatientDetailResponse {
  patient: PatientDetail;
}

/** What deserves a closer look, from what the AI read on the ID photos (Admin API: services/patientCardRead.js). */
export type PatientCardFlag = 'birth_date_differs' | 'gender_differs' | 'card_expired' | 'same_id_other_account';

/**
 * What the AI read from the ID photos, beside what the patient submitted. Each value is null when it was not read for
 * sure; `matches` is null where there was nothing to compare. Never the national ID itself: its last 4 digits only.
 */
export interface PatientCardRead {
  birthDate: string | null;
  gender: 'male' | 'female' | null;
  nationalIdLast4: string | null;
  cardExpiresAt: string | null;
  cardExpired: boolean | null;
  /** Other accounts whose uploaded ID had the same number */
  otherAccounts: number | null;
  matches: { birthDate: boolean | null; gender: boolean | null };
}

export interface PatientVerificationListItem {
  id: string;
  status: 'pending' | 'verified' | 'rejected';
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
  patient: {
    id: string;
    fullName: string | null;
    gender: PatientGender;
    age: number | null;
    governorate: string | null;
  } | null;
  totalSubmissions: number;
  cardFlags?: PatientCardFlag[];
}

export interface PatientVerificationListParams {
  page?: number;
  limit?: number;
  status?: 'pending' | 'verified' | 'rejected' | 'all';
  search?: string;
}

export interface PatientVerificationListResponse {
  verifications: PatientVerificationListItem[];
  total: number;
  page: number;
}

/**
 * One photo of an identity submission, ready to open: a short-lived link (`expiresIn` seconds) to the file the
 * patient uploaded in the Client app. `unavailable` says why there is no link (no file, storage not configured, error).
 */
export interface PatientVerificationPhoto {
  url: string | null;
  kind: 'image' | 'pdf' | null;
  expiresIn: number | null;
  unavailable: 'missing' | 'storage_not_configured' | 'error' | null;
}

export interface PatientAiReview {
  state: 'queued' | 'processing' | 'completed' | 'unavailable' | 'closed';
  recommendation?: 'manual_review' | 'additional_review' | 'prechecks_passed';
  checks?: Record<string, 'pass' | 'review' | 'unavailable' | 'not_checked'>;
  finishedAt?: string | null;
}

export type PatientEvidenceSlot = 'idDocument' | 'idBackDocument' | 'selfie';

export interface PatientVerificationDetail {
  verification: {
    id: string;
    status: 'pending' | 'verified' | 'rejected';
    idDocument?: PatientVerificationPhoto;
    idBackDocument?: PatientVerificationPhoto | null;
    backRequired?: boolean;
    retainableSlots?: PatientEvidenceSlot[];
    reusableEvidenceSlots?: PatientEvidenceSlot[];
    aiReview?: PatientAiReview | null;
    cardRead?: PatientCardRead | null;
    selfie?: PatientVerificationPhoto;
    idDocumentUrl: string | null;
    selfieUrl: string | null;
    rejectionReason: string | null;
    createdAt: string;
    reviewedAt: string | null;
    reviewedBy: {
      id: string;
      name: string;
      email: string;
      role: string;
    } | null;
  };
  patient: {
    id: string;
    fullName: string | null;
    dateOfBirth: string | null;
    gender: PatientGender;
    location: {
      governorate: string | null;
      area: string | null;
    };
    identityStatus: PatientIdentityStatus;
  } | null;
  user: {
    phoneMasked: string;
    isActive: boolean;
  } | null;
  history: {
    id: string;
    status: 'pending' | 'verified' | 'rejected';
    rejectionReason: string | null;
    createdAt: string;
    reviewedAt: string | null;
  }[];
}

/**
 * The verification detail endpoint returns the `detail()` payload directly under the envelope's
 * `data` key (verification + patient + user + history), so this is the detail object itself.
 */
export type PatientVerificationDetailResponse = PatientVerificationDetail;

export interface ApproveVerificationResponse {
  verification: {
    id: string;
    status: 'verified';
    reviewedAt: string;
    reviewedBy: {
      id: string;
      name: string;
      email: string;
      role: string;
    } | null;
  };
}

export interface RejectVerificationRequest {
  rejectionReason: string;
  keepSlots?: PatientEvidenceSlot[];
}

export interface RejectVerificationResponse {
  verification: {
    id: string;
    status: 'rejected';
    rejectionReason: string;
    reviewedAt: string;
    reviewedBy: {
      id: string;
      name: string;
      email: string;
      role: string;
    } | null;
  };
}

export interface VerificationActionResult {
  success: boolean;
  error?: string;
}