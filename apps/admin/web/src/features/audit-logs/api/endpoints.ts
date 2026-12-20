/**
 * src/features/audit-logs/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for Audit Logs API (owner only).
 * Injects into the global baseApi defined in store/baseApi.ts
 */

import { baseApi } from '@/store/baseApi'
import type {
  AuditLogsListResponse,
  AuditLogsQueryParams,
} from '../types'

export const auditLogsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // ============================================================================
    // Audit Logs List (with filters)
    // ============================================================================
    getAuditLogs: builder.query<AuditLogsListResponse, AuditLogsQueryParams | void>({
      query: (params) => ({
        url: '/audit-logs',
        params: params ?? undefined,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.logs.map(({ id }) => ({ type: 'AuditLog' as const, id })),
              { type: 'AuditLog', id: 'LIST' },
            ]
          : [{ type: 'AuditLog', id: 'LIST' }],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetAuditLogsQuery,
} = auditLogsApi