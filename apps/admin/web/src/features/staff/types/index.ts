/**
 * src/features/staff/types/index.ts
 * ------------------------------------------------------------------
 * TypeScript types matching backend contracts for staff management.
 * All types derived from backend controllers, services, and validators.
 */

export type StaffRole = 'owner' | 'super-admin' | 'admin';
export type StaffStatus = 'active' | 'inactive';

/**
 * The areas an account may open. These names are the API's own set
 * (api/src/constants/roles.js -> PERMISSIONS) and are what the backend accepts.
 */
export type StaffPermission =
  | 'providers'
  | 'patients'
  | 'services'
  | 'bookings'
  | 'reports'
  | 'balance'
  | 'commission'
  | 'feedback'
  | 'community'
  | 'provider_applications'
  | 'service_applications'
  | 'practical_exams'
  | 'interviews'
  | 'community_view'
  | 'community_reports'
  | 'community_delete_posts'
  | 'community_delete_comments'
  | 'community_categories'
  | 'community_lock'
  | 'community_seo'
  | 'community_audit'
  | 'medical'
  | 'staff_create_admin'
  | 'booking_verification_override'
  | 'booking_completion_review';

/** The set of areas granted to an account (the owner holds them all). */
export type StaffPermissions = StaffPermission[];

export interface Staff {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  permissions: StaffPermissions;
  status: StaffStatus;
  mfaEnabled: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffListParams {
  status?: StaffStatus;
  page?: number;
  limit?: number;
  q?: string;
}

export interface StaffListResponse {
  staff: Staff[];
  page: number;
  results: number;
}

export interface CreateStaffRequest {
  name: string;
  email: string;
  password: string;
  passwordConfirm: string;
  role: StaffRole;
  permissions: StaffPermissions;
  currentPassword: string;
}

export interface UpdatePermissionsRequest {
  permissions: StaffPermissions;
  currentPassword: string;
}

export interface UpdateRoleRequest {
  role: StaffRole;
  currentPassword: string;
}

export interface DeactivateStaffRequest {
  currentPassword: string;
}

export interface ReactivateStaffRequest {
  currentPassword: string;
}

export interface ResetMfaRequest {
  currentPassword: string;
}

export interface StaffDetailResponse {
  staff: Staff;
}
