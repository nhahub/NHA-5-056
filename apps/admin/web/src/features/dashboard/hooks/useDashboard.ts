/**
 * src/features/dashboard/hooks/useDashboard.ts
 * ------------------------------------------------------------------
 * React hook for fetching and using dashboard data.
 */

import { useGetDashboardQuery } from '../api/endpoints'
import type { DashboardSections } from '../types'
import { useAccess } from '@/hooks/useAccess'

export function useDashboard() {
  const { role, hasPermission } = useAccess()

  const {
    data,
    error,
    isLoading,
    isFetching,
    isError,
    refetch,
    ...rest
  } = useGetDashboardQuery(undefined, {
    // Dashboard is critical - don't skip
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  })

  const sections: DashboardSections = data?.data?.sections ?? {}
  const generatedAt = data?.data?.generatedAt

  // Helper to check if a section is available (not failed)
  const isSectionAvailable = (key: keyof DashboardSections): boolean => {
    const section = sections[key]
    return section !== undefined && section !== null && !('unavailable' in section)
  }

  // Check role-based section visibility
  const canViewSection = (key: keyof DashboardSections): boolean => {
    const permissionMap: Record<string, string> = {
      providers: 'providers',
      assessments: 'providers',
      patients: 'patients',
      services: 'services',
      balance: 'balance',
      commission: 'commission',
      bookings: 'bookings',
      staff: 'staff',
      operations: 'balance', // owner only sees all, others see their own
    }

    const permission = permissionMap[key]
    if (!permission) return false

    // Owner (rank 3) can see all sections
    if (role === 'owner') return true

    if (permission === 'staff') {
      // Only super-admin can see staff section
      return role === 'super-admin'
    }

    if (permission === 'operations') {
      // Only reached when role is not owner (owner already returned above)
      return false
    }

    return hasPermission(permission)
  }

  return {
    // Data
    sections,
    generatedAt,
    isError,
    error,
    isLoading,
    isFetching,

    // Helpers
    isSectionAvailable,
    canViewSection,

    // Actions
    refetch,
    ...rest,
  }
}

/**
 * Get section data with availability check
 */
export function useDashboardSection<K extends keyof DashboardSections>(
  sectionKey: K,
): {
  section: DashboardSections[K]
  available: boolean
  loading: boolean
} {
  const dashboard = useDashboard()
  const { sections, isLoading } = dashboard

  const section = sections[sectionKey] as DashboardSections[K] | undefined
  const available = section !== undefined && !('unavailable' in (section ?? {}))

  return {
    section: available ? section! : { unavailable: true } as DashboardSections[K],
    available,
    loading: isLoading,
  }
}