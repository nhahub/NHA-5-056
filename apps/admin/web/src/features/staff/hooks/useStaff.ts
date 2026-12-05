/**
 * src/features/staff/hooks/useStaff.ts
 * ------------------------------------------------------------------
 * Custom hooks for staff management with role-based access.
 * Encapsulates query parameters, filtering, and permission logic.
 */

import { useMemo } from 'react';
import { getRoleBadgeClasses } from '@/lib/roleIdentity';
import type { StaffRole, StaffStatus, StaffPermission, StaffListParams, StaffPermissions } from '../types';
import {
  useGetAllStaffQuery,
  useGetStaffQuery,
  useCreateStaffMutation,
  useUpdatePermissionsMutation,
  useUpdateRoleMutation,
  useDeactivateStaffMutation,
  useReactivateStaffMutation,
  useResetMfaMutation,
} from '../api/endpoints';

/**
 * Hook to fetch staff members with URL-synced filters.
 */
export function useStaff(params: StaffListParams = {}) {
  const { page = 1, limit = 20, ...filters } = params;

  const query = useGetAllStaffQuery(
    { page, limit, ...filters },
    {
      refetchOnFocus: false,
    }
  );

  const urlParams = useMemo(() => {
    const searchParams = new URLSearchParams();
    if (filters.status) searchParams.set('status', filters.status);
    if (page > 1) searchParams.set('page', String(page));
    if (limit !== 20) searchParams.set('limit', String(limit));
    return searchParams.toString();
  }, [filters.status, page, limit]);

  return {
    ...query,
    staff: query.data?.staff || [],
    total: query.data?.results || 0,
    currentPage: query.data?.page || 1,
    urlParams,
  };
}

/**
 * Hook to fetch a single staff member by ID.
 */
export function useStaffMember(id: string | undefined, enabled = true) {
  return useGetStaffQuery(id!, {
    skip: !enabled || !id,
  });
}

/**
 * Hook for staff mutation actions.
 */
export function useStaffActions() {
  const [create] = useCreateStaffMutation();
  const [updatePermissions] = useUpdatePermissionsMutation();
  const [updateRole] = useUpdateRoleMutation();
  const [deactivate] = useDeactivateStaffMutation();
  const [reactivate] = useReactivateStaffMutation();
  const [resetMfa] = useResetMfaMutation();

  return {
    create,
    updatePermissions,
    updateRole,
    deactivate,
    reactivate,
    resetMfa,
  };
}

/**
 * Role badge color mapping (shared role design tokens:
 * Owner = gold · Super Admin = violet · Admin = blue).
 */
export function getRoleBadgeClass(role: StaffRole): string {
  return getRoleBadgeClasses(role);
}

/**
 * Status badge color mapping.
 */
export function getStatusBadgeClass(status: StaffStatus): string {
  const base = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium';
  switch (status) {
    case 'active':
      return `${base} bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200`;
    case 'inactive':
      return `${base} bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200`;
    default:
      return `${base} bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200`;
  }
}

/**
 * Every area the API knows, in the order the UI shows them.
 */
export const STAFF_PERMISSIONS: StaffPermission[] = [
  'providers',
  'patients',
  'services',
  'bookings',
  'reports',
  'balance',
  'commission',
  'feedback',
];

/**
 * Permission label mapping.
 */
export const PERMISSION_LABELS: Record<StaffPermission, string> = {
  providers: 'Providers',
  patients: 'Patients',
  services: 'Services',
  bookings: 'Bookings',
  reports: 'Reports',
  balance: 'Balance',
  commission: 'Commission',
  feedback: 'Reviews & Complaints',
};

/**
 * Available filter options for staff list.
 */
export const STAFF_STATUS_FILTERS: { value: StaffStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

/**
 * Role options for create/edit (filtered by current user's role).
 * Only roles STRICTLY below the current one can be granted (the backend rejects the rest).
 */
export function getAvailableRoles(currentUserRole: StaffRole): StaffRole[] {
  switch (currentUserRole) {
    case 'owner':
      // Nobody can create a second owner, so 'owner' is never offered.
      return ['super-admin', 'admin'];
    case 'super-admin':
      return ['admin'];
    case 'admin':
    default:
      return [];
  }
}

/**
 * Default permissions: none granted.
 */
export const DEFAULT_PERMISSIONS: StaffPermissions = [];

/**
 * The areas the current user may grant: only the ones they hold themselves.
 */
export function getGrantablePermissions(currentUserPermissions: StaffPermissions): StaffPermission[] {
  return STAFF_PERMISSIONS.filter((area) => currentUserPermissions.includes(area));
}