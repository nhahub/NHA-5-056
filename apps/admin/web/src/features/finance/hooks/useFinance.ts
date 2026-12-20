/**
 * src/features/finance/hooks/useFinance.ts
 * ------------------------------------------------------------------
 * Finance hooks - wrapper hooks over RTK Query endpoints.
 */

import {
  useGetProvidersQuery,
  useGetProviderQuery,
  useGetLedgerQuery,
  useGetTopupsQuery,
  useGetCommissionQuery,
  useGetReconciliationQuery,
  useGetOverviewReportQuery,
  useGetBookingsReportQuery,
  useGetRevenueReportQuery,
  useGetTopServicesReportQuery,
  useGetTopProvidersReportQuery,
  useAdjustBalanceMutation,
  useRecordTopupMutation,
  useRecordDirectTopupMutation,
  useRejectTopupMutation,
  useUpdateCommissionMutation,
} from '../api/endpoints'
import type {
  ProviderBalanceItem,
  ProviderDetailResponse,
  CommissionRate,
  LedgerEntry,
  BankTopup,
  TopupStatus,
  LedgerType,
  ReportGroupBy,
} from '../types'
import { useAccess } from '@/hooks/useAccess'

// ============================================================================
// Providers Balance Hooks
// ============================================================================

export interface UseProvidersBalanceParams {
  page?: number
  limit?: number
  state?: 'all' | 'zero_or_negative' | 'positive'
  q?: string
  search?: string
}

export interface UseProvidersBalanceReturn {
  providers: ProviderBalanceItem[]
  total: number
  page: number
  isLoading: boolean
  isFetching: boolean
  canView: boolean
  refetch: () => ReturnType<ReturnType<typeof useGetProvidersQuery>['refetch']> | void
}

export function useProvidersBalance(params: UseProvidersBalanceParams = {}): UseProvidersBalanceReturn {
  const { hasPermission } = useAccess()
  const canView = hasPermission('balance')

  const { data, isLoading, isFetching, refetch } = useGetProvidersQuery(
    {
      page: params.page,
      limit: params.limit,
      state: params.state,
      q: params.q ?? params.search,
    },
    {
      skip: !canView,
    },
  )

  return {
    providers: canView ? (data?.providers ?? []) : [],
    total: canView ? (data?.total ?? 0) : 0,
    page: data?.page ?? 1,
    isLoading: isLoading && canView,
    isFetching: isFetching && canView,
    canView,
    refetch,
  }
}

export interface UseProviderDetailReturn {
  provider: ProviderDetailResponse | undefined
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  error: unknown
  refetch: () => void
}

export function useProviderDetail(providerId: string | null): UseProviderDetailReturn {
  const { hasPermission } = useAccess()
  const canView = hasPermission('balance') && !!providerId

  const { data, isLoading, isFetching, isError, error, refetch } = useGetProviderQuery(
    providerId ?? '',
    { skip: !canView },
  )

  return {
    provider: canView ? data : undefined,
    isLoading: isLoading && canView,
    isFetching: isFetching && canView,
    isError,
    error,
    refetch: canView ? refetch : () => {},
  }
}

// ============================================================================
// Commission Rate Hook
// ============================================================================

export interface UseCommissionRateReturn {
  commission: CommissionRate | undefined
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  error: unknown
  refetch: () => ReturnType<ReturnType<typeof useGetCommissionQuery>['refetch']> | void
}

export function useCommissionRate(): UseCommissionRateReturn {
  const { hasPermission } = useAccess()
  const canView = hasPermission('commission')

  const { data, isLoading, isFetching, isError, error, refetch } = useGetCommissionQuery(
    undefined,
    { skip: !canView },
  )

  return {
    commission: canView ? data : undefined,
    isLoading: isLoading && canView,
    isFetching: isFetching && canView,
    isError,
    error,
    refetch,
  }
}

// ============================================================================
// Ledger Hooks
// ============================================================================

export interface UseLedgerParams {
  page?: number
  limit?: number
  providerId?: string
  type?: LedgerType
  from?: string
  to?: string
}

export interface UseLedgerReturn {
  entries: LedgerEntry[]
  total: number
  page: number
  isLoading: boolean
  isFetching: boolean
  refetch: () => void
}

export function useLedger(params: UseLedgerParams = {}): UseLedgerReturn {
  const { hasPermission } = useAccess()
  const canView = hasPermission('balance')

  const { data, isLoading, isFetching, refetch } = useGetLedgerQuery(params, {
    skip: !canView,
    refetchOnMountOrArgChange: true,
  })

  return {
    entries: canView ? (data?.entries ?? []) : [],
    total: canView ? (data?.total ?? 0) : 0,
    page: data?.page ?? 1,
    isLoading: isLoading && canView,
    isFetching: isFetching && canView,
    refetch,
  }
}

// ============================================================================
// Top-ups Hooks
// ============================================================================

export interface UseTopupsParams {
  page?: number
  limit?: number
  status?: TopupStatus | 'all'
  providerId?: string
}

export interface UseTopupsReturn {
  topups: BankTopup[]
  total: number
  page: number
  isLoading: boolean
  isFetching: boolean
  refetch: () => void
}

export function useTopups(params: UseTopupsParams = {}): UseTopupsReturn {
  const { hasPermission } = useAccess()
  const canView = hasPermission('balance')

  const { data, isLoading, isFetching, refetch } = useGetTopupsQuery(params, {
    skip: !canView,
    refetchOnMountOrArgChange: true,
  })

  return {
    topups: canView ? (data?.topups ?? []) : [],
    total: canView ? (data?.total ?? 0) : 0,
    page: data?.page ?? 1,
    isLoading: isLoading && canView,
    isFetching: isFetching && canView,
    refetch,
  }
}

// ============================================================================
// Mutations
// ============================================================================

export function useAdjustBalance() {
  const [trigger, result] = useAdjustBalanceMutation()
  return {
    trigger,
    isLoading: result.isLoading,
    isSuccess: result.isSuccess,
    isError: result.isError,
    error: result.error,
    mutate: trigger,
    mutateAsync: trigger,
  }
}

export function useRecordTopup() {
  const [trigger, result] = useRecordTopupMutation()
  return {
    trigger,
    isLoading: result.isLoading,
    isSuccess: result.isSuccess,
    isError: result.isError,
    error: result.error,
    mutate: trigger,
    mutateAsync: trigger,
  }
}

export function useRecordDirectTopup() {
  const [trigger, result] = useRecordDirectTopupMutation()
  return {
    trigger,
    isLoading: result.isLoading,
    isSuccess: result.isSuccess,
    isError: result.isError,
    error: result.error,
    mutate: trigger,
    mutateAsync: trigger,
  }
}

export function useRejectTopup() {
  const [trigger, result] = useRejectTopupMutation()
  return {
    trigger,
    isLoading: result.isLoading,
    isSuccess: result.isSuccess,
    isError: result.isError,
    error: result.error,
    mutate: trigger,
    mutateAsync: trigger,
  }
}

export function useUpdateCommission() {
  const [trigger, result] = useUpdateCommissionMutation()
  return {
    trigger,
    isLoading: result.isLoading,
    isSuccess: result.isSuccess,
    isError: result.isError,
    error: result.error,
    mutate: trigger,
    mutateAsync: trigger,
  }
}

// ============================================================================
// Reconciliation Hook
// ============================================================================

export function useReconciliation() {
  const { role, hasPermission } = useAccess()
  const canView = (role === 'owner' || role === 'super-admin') && hasPermission('balance')

  const { data, isLoading, isFetching, isError, error, refetch } = useGetReconciliationQuery(
    undefined,
    { skip: !canView },
  )

  return {
    reconciliation: canView ? data : undefined,
    isLoading: isLoading && canView,
    isFetching,
    isError,
    error,
    canView,
    refetch,
  }
}

// ============================================================================
// Report Hooks
// ============================================================================

export function useOverviewReport(from: string, to: string) {
  const { hasPermission } = useAccess()
  const canView = hasPermission('reports')

  const { data, isLoading, error, refetch } = useGetOverviewReportQuery(
    { from, to },
    { skip: !canView },
  )

  return {
    report: canView ? data : undefined,
    isLoading: isLoading && canView,
    error,
    refetch: canView ? refetch : () => {},
  }
}

export function useBookingsReport(range: { from: string; to: string; groupBy?: ReportGroupBy }) {
  const { hasPermission } = useAccess()
  const canView = hasPermission('reports')

  const { data, isLoading, error, refetch } = useGetBookingsReportQuery(range, { skip: !canView })

  return {
    report: canView ? data : undefined,
    isLoading: isLoading && canView,
    error,
    refetch: canView ? refetch : () => {},
  }
}

export function useRevenueReport(range: { from: string; to: string; groupBy?: ReportGroupBy }) {
  const { hasPermission } = useAccess()
  const canView = hasPermission('reports')

  const { data, isLoading, error, refetch } = useGetRevenueReportQuery(range, { skip: !canView })

  return {
    report: canView ? data : undefined,
    isLoading: isLoading && canView,
    error,
    refetch: canView ? refetch : () => {},
  }
}

export function useTopServicesReport(params: { from: string; to: string; limit?: number }) {
  const { hasPermission } = useAccess()
  const canView = hasPermission('reports')

  const { data, isLoading, error, refetch } = useGetTopServicesReportQuery(params, { skip: !canView })

  return {
    report: canView ? data : undefined,
    isLoading: isLoading && canView,
    error,
    refetch: canView ? refetch : () => {},
  }
}

export function useTopProvidersReport(params: { from: string; to: string; limit?: number }) {
  const { hasPermission } = useAccess()
  const canView = hasPermission('reports')

  const { data, isLoading, error, refetch } = useGetTopProvidersReportQuery(params, { skip: !canView })

  return {
    report: canView ? data : undefined,
    isLoading: isLoading && canView,
    error,
    refetch: canView ? refetch : () => {},
  }
}
