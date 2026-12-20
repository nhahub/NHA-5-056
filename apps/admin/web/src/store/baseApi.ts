/**
 * src/store/baseApi.ts
 * ------------------------------------------------------------------
 * The single RTK Query API instance every feature injects its endpoints into.
 *
 * It deliberately REUSES the auth plumbing in `lib/api.ts` instead of duplicating it:
 *  - the access token is read from the same in-memory store (`getAccessToken`),
 *  - an expired token is refreshed through the same single-flight helper (`refreshAccessToken`), so
 *    concurrent 401s (from several queries) still trigger exactly ONE /auth/refresh,
 *  - a dead refresh cookie fires the same session-expired handler (`notifyUnauthorized`).
 *
 * RTK Query is used ONLY for authenticated domain data. The auth flows (login / MFA / logout) keep
 * using the `api` client directly, so nothing about the existing authentication behaviour changes.
 */

import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query'

import { getAccessToken, isSessionRefusal, notifyUnauthorized, refreshAccessToken } from '@/lib/api'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  // Same origin: sends/receives the HttpOnly refresh cookie.
  credentials: 'include',
  prepareHeaders: (headers) => {
    const token = getAccessToken()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    return headers
  },
})

/**
 * Wrap the base query with a one-shot re-authentication: on a 401 we refresh the access token once
 * (shared across all in-flight requests) and replay the original request. If the server refuses the
 * refresh the session is over, so we notify the app to return to the login screen. If the server could
 * not be reached the request just fails: the session stays and the next refresh tries again.
 */
const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  let result = await rawBaseQuery(args, api, extraOptions)

  if (result.error?.status === 401) {
    try {
      await refreshAccessToken()
      result = await rawBaseQuery(args, api, extraOptions)
    } catch (error) {
      if (isSessionRefusal(error)) notifyUnauthorized(error)
    }
  }

  return result
}

/**
 * Cache tags — the invalidation vocabulary shared by every feature slice. A mutation lists the tags
 * it invalidates and RTK Query refetches exactly the affected queries (never a manual refetch storm).
 */
export const TAG_TYPES = [
  'Me',
  'Session',
  'Staff',
  'AuditLog',
  'ProviderApplication',
  'ProviderApplications',
  'ProviderDocument',
  'Assessment',
  'Profession',
  'Patient',
  'Patients',
  'PatientVerification',
  'Verifications',
  'Service',
  'ServiceAccess',
  'ServiceAccesses',
  'ServiceApplication',
  'ServiceApplications',
  'ServiceCard',
  'ServiceCards',
  'ServiceCatalog',
  'ServiceCategory',
  'ServiceCategories',
  'OnlineExam',
  'OnlineExams',
  'ExamAttempt',
  'ExamAttempts',
  'QuestionBank',
  'Balance',
  'LedgerEntry',
  'BankTopup',
  'Commission',
  'CommissionRule',
  'Booking',
  'Report',
  'Dashboard',
] as const

export type TagType = (typeof TAG_TYPES)[number]

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: TAG_TYPES,
  // Endpoints are injected per feature so this file never grows into a monolith.
  endpoints: () => ({}),
})
