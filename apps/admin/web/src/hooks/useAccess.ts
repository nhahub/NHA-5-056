/**
 * src/hooks/useAccess.ts
 * ------------------------------------------------------------------
 * Role- and permission-based helpers for the signed-in staff member.
 * Mirrors the backend rules: the owner implicitly has every permission.
 */

import { allowsStaff } from '@/lib/staffPermissions'
import { useAuth } from '@/hooks/useAuth'
import type { StaffRole } from '@/types/auth'

export function useAccess() {
  const { user } = useAuth()
  const role = user?.role ?? null
  const permissions = user?.permissions ?? []

  return {
    role,
    permissions,
    /** True when the staff has one of the given roles. */
    hasRole: (roles: StaffRole[]) => (role ? roles.includes(role) : false),
    /** True when the staff may open the given area (the owner always can). */
    hasPermission: (permission: string) => allowsStaff(role,permissions,permission),
  }
}
