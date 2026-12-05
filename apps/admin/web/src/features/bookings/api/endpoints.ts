/**
 * src/features/bookings/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for Bookings API (read-only monitor).
 * Injects into the global baseApi defined in store/baseApi.ts
 */

import { baseApi } from '@/store/baseApi'
import type {
  BookingsListResponse,
  BookingDetailResponse,
  BookingsQueryParams,
} from '../types'

export const bookingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // ============================================================================
    // Bookings List (with filters)
    // ============================================================================
    getBookings: builder.query<BookingsListResponse, BookingsQueryParams | void>({
      query: (params) => ({
        url: '/bookings',
        params: params ?? undefined,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.bookings.map(({ id }) => ({ type: 'Booking' as const, id })),
              { type: 'Booking', id: 'LIST' },
            ]
          : [{ type: 'Booking', id: 'LIST' }],
    }),

    // ============================================================================
    // Booking Detail
    // ============================================================================
    getBooking: builder.query<BookingDetailResponse, string>({
      query: (id) => `/bookings/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Booking', id }],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetBookingsQuery,
  useGetBookingQuery,
} = bookingsApi