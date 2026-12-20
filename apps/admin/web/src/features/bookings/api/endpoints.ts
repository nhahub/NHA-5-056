/**
 * src/features/bookings/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for booking monitoring and lifecycle interventions.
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

    overrideVisitStart: builder.mutation<{ status: 'success'; data: unknown }, { id: string; reason: string; currentPassword: string }>({
      query: ({ id, ...body }) => ({ url: `/bookings/${id}/visit-start/override`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Booking', id }, { type: 'Booking', id: 'LIST' }],
    }),

    acknowledgeVisitReview: builder.mutation<{ status: 'success'; data: unknown }, { id: string; note: string }>({
      query: ({ id, ...body }) => ({ url: `/bookings/${id}/visit-review/acknowledge`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Booking', id }, { type: 'Booking', id: 'LIST' }],
    }),

    resolveVisitDispute: builder.mutation<{ status: 'success'; data: unknown }, { id: string; decision: 'resolve' | 'dismiss'; reason: string; currentPassword: string }>({
      query: ({ id, ...body }) => ({ url: `/bookings/${id}/visit-dispute/resolve`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Booking', id }, { type: 'Booking', id: 'LIST' }],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetBookingsQuery,
  useGetBookingQuery,
  useOverrideVisitStartMutation,
  useResolveVisitDisputeMutation,
  useAcknowledgeVisitReviewMutation,
} = bookingsApi