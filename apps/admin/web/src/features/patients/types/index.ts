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
  fullName: string | null;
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
  verifications: VerificationSummary[];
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

export interface PatientVerificationDetail {
  verification: {
    id: string;
    status: 'pending' | 'verified' | 'rejected';
    idDocumentUrl: string;
    selfieUrl: string;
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