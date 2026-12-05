/**
 * src/features/audit-logs/hooks/useAuditLogs.ts
 * ------------------------------------------------------------------
 * Hooks for fetching and managing audit logs data.
 * Provides typed query hooks and filter state management.
 */

import { useCallback, useState } from 'react'
import {
  useGetAuditLogsQuery,
} from '../api/endpoints'
import type {
  AuditLogEntry,
  AuditLogsQueryParams,
} from '../types'

// ---------------------------------------------------------------------------
// Audit Logs List Hook
// ---------------------------------------------------------------------------

export interface UseAuditLogsListReturn {
  // Data
  logs: AuditLogEntry[]
  total: number
  currentPage: number
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  error: unknown

  // Filter state
  filters: AuditLogsQueryParams
  setFilters: (filters: AuditLogsQueryParams) => void
  setPage: (page: number) => void

  // Actions
  refetch: () => void
}

export function useAuditLogsList(initialFilters: AuditLogsQueryParams = {}): UseAuditLogsListReturn {
  const [filters, setFilters] = useState<AuditLogsQueryParams>({
    page: 1,
    limit: 20,
    ...initialFilters,
  })

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetAuditLogsQuery(filters, {
    // Keep data fresh when filters change
    refetchOnMountOrArgChange: true,
  })

  const logs = data?.data?.logs ?? []
  const total = data?.total ?? 0
  const currentPage = data?.page ?? 1

  const handleSetFilters = useCallback((newFilters: AuditLogsQueryParams) => {
    setFilters((prev) => ({ ...prev, ...newFilters, page: 1 }))
  }, [])

  const handleSetPage = useCallback((page: number) => {
    setFilters((prev) => ({ ...prev, page }))
  }, [])

  return {
    // Data
    logs,
    total,
    currentPage,
    isLoading,
    isFetching,
    isError,
    error,

    // Filter state
    filters,
    setFilters: handleSetFilters,
    setPage: handleSetPage,

    // Actions
    refetch,
  }
}

// ---------------------------------------------------------------------------
// Status Helper Exports
// ---------------------------------------------------------------------------

export {
  getActionLabel,
  getActionBadgeClass,
} from '../types'