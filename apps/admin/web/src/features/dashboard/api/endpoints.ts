/**
 * src/features/dashboard/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for dashboard API.
 *
 * Injects into the global baseApi defined in store/baseApi.ts
 */

import { baseApi } from '@/store/baseApi'
import type { DashboardResponse } from '../types'

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDashboard: builder.query<DashboardResponse, void>({
      query: () => `/dashboard`,
      providesTags: ['Dashboard'],
    }),
  }),
  overrideExisting: false,
})

export const { useGetDashboardQuery } = dashboardApi