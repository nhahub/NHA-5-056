/**
 * src/features/bookings/hooks/useBookings.ts
 * ------------------------------------------------------------------
 * Hooks for fetching and managing bookings data.
 * Provides typed query hooks and filter state management.
 */

import { useCallback, useState } from 'react'
import { useAccess } from '@/hooks/useAccess'
import {
  useGetBookingsQuery,
  useGetBookingQuery,
} from '../api/endpoints'
import type {
  BookingListItem,
  BookingDetail,
  BookingsQueryParams,
} from '../types'

// ---------------------------------------------------------------------------
// Bookings List Hook
// ---------------------------------------------------------------------------

export interface UseBookingsListReturn {
  // Data
  bookings: BookingListItem[]
  total: number
  currentPage: number
  isLoading: boolean
  isError: boolean

  // Filter state
  filters: BookingsQueryParams
  setFilters: (filters: BookingsQueryParams) => void
  setPage: (page: number) => void

  // Actions
  refetch: () => void
}

export function useBookingsList(initialFilters: BookingsQueryParams = {}): UseBookingsListReturn {
  const { hasPermission } = useAccess()
  const canView = hasPermission('bookings')

  const [filters, setFilters] = useState<BookingsQueryParams>({
    page: 1,
    limit: 20,
    status: 'all',
    ...initialFilters,
  })

  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useGetBookingsQuery(filters, {
    skip: !canView,
    // Keep data fresh when filters change
    refetchOnMountOrArgChange: true,
  })

  const bookings = canView ? (data?.data?.bookings ?? []) : []
  const total = canView ? (data?.total ?? 0) : 0
  const currentPage = data?.page ?? 1

  const handleSetFilters = useCallback((newFilters: BookingsQueryParams) => {
    setFilters((prev) => ({ limit: prev.limit ?? 20, ...newFilters, page: 1 }))
  }, [])

  const handleSetPage = useCallback((page: number) => {
    setFilters((prev) => ({ ...prev, page }))
  }, [])

  return {
    // Data
    bookings,
    total,
    currentPage,
    isLoading,
    isError,

    // Filter state
    filters,
    setFilters: handleSetFilters,
    setPage: handleSetPage,

    // Actions
    refetch,
  }
}

// ---------------------------------------------------------------------------
// Booking Detail Hook
// ---------------------------------------------------------------------------

export interface UseBookingDetailReturn {
  booking: BookingDetail | null
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  error: unknown
  refetch: () => void
}

export function useBookingDetail(bookingId: string | null): UseBookingDetailReturn {
  const { hasPermission } = useAccess()
  const canView = hasPermission('bookings') && Boolean(bookingId)

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetBookingQuery(bookingId ?? '', {
    skip: !canView,
  })

  return {
    booking: canView ? (data?.data?.booking ?? null) : null,
    isLoading: isLoading && canView,
    isFetching: isFetching && canView,
    isError,
    error,
    refetch,
  }
}

// ---------------------------------------------------------------------------
// Status Helper Exports
// ---------------------------------------------------------------------------

export {
  getBookingStatusLabel,
  getBookingStatusBadgeClass,
  getPaymentStatusLabel,
  getPaymentStatusBadgeClass,
  getBookingSourceLabel,
  getCancelledByLabel,
} from '../types'