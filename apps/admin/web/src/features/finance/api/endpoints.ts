/**
 * src/features/finance/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for Finance API.
 * All envelopes are unwrapped here via `unwrapList` / `unwrapSingle` so UI components
 * receive clean typed payloads matching backend contracts.
 */

import { baseApi } from '@/store/baseApi'
import { unwrapList, unwrapSingle, type ListEnvelope, type SingleEnvelope } from '@/lib/response'
import type {
  ProviderBalanceItem,
  ProvidersListResponse,
  ProviderDetailResponse,
  LedgerEntry,
  LedgerListResponse,
  BankTopup,
  TopupsListResponse,
  TopupDetailResponse,
  RecordDirectRequest,
  RecordDirectResponse,
  RecordTopupRequest,
  RecordTopupResponse,
  RejectTopupRequest,
  RejectTopupResponse,
  AdjustmentRequest,
  AdjustmentResponse,
  CommissionRate,
  UpdateCommissionRequest,
  UpdateCommissionResponse,
  ReconciliationReport,
  OverviewReport,
  BookingsReport,
  RevenueReport,
  TopServicesReport,
  TopProvidersReport,
  ProvidersQueryParams,
  LedgerQueryParams,
  TopupsQueryParams,
  OverviewQueryParams,
  SeriesQueryParams,
  TopQueryParams,
} from '../types'

export const financeApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // ============================================================================
    // Provider Balances
    // ============================================================================
    getProviders: builder.query<ProvidersListResponse, ProvidersQueryParams | void>({
      query: (params) => ({
        url: '/balance/providers',
        params: params
          ? {
              page: params.page || 1,
              limit: params.limit || 20,
              state: params.state,
              q: params.q,
            }
          : undefined,
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ providers: ProviderBalanceItem[] }>),
      providesTags: (result) =>
        result
          ? [
              ...result.providers.map(({ provider }) => ({ type: 'Balance' as const, id: provider.id })),
              { type: 'Balance', id: 'LIST' },
            ]
          : [{ type: 'Balance', id: 'LIST' }],
    }),

    getProvider: builder.query<ProviderDetailResponse, string>({
      query: (providerId) => `/balance/providers/${providerId}`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<ProviderDetailResponse>),
      providesTags: (_result, _error, providerId) => [{ type: 'Balance', id: providerId }],
    }),

    adjustBalance: builder.mutation<AdjustmentResponse, { providerId: string; data: AdjustmentRequest }>({
      query: ({ providerId, data }) => ({
        url: `/balance/providers/${providerId}/adjustments`,
        method: 'POST',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<AdjustmentResponse>),
      invalidatesTags: (_result, _error, { providerId }) => [
        { type: 'Balance', id: providerId },
        { type: 'Balance', id: 'LIST' },
        { type: 'LedgerEntry', id: 'LIST' },
        'Dashboard',
        'Report',
      ],
    }),

    // ============================================================================
    // Ledger Entries
    // ============================================================================
    getLedger: builder.query<LedgerListResponse, LedgerQueryParams | void>({
      query: (params) => ({
        url: '/balance/ledger',
        params: params
          ? {
              page: params.page || 1,
              limit: params.limit || 20,
              providerId: params.providerId,
              type: params.type,
              from: params.from,
              to: params.to,
            }
          : undefined,
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ entries: LedgerEntry[] }>),
      providesTags: (result) =>
        result
          ? [
              ...result.entries.map(({ id }) => ({ type: 'LedgerEntry' as const, id })),
              { type: 'LedgerEntry', id: 'LIST' },
            ]
          : [{ type: 'LedgerEntry', id: 'LIST' }],
    }),

    // ============================================================================
    // Bank Top-ups
    // ============================================================================
    getTopups: builder.query<TopupsListResponse, TopupsQueryParams | void>({
      query: (params) => ({
        url: '/balance/top-ups',
        params: params
          ? {
              page: params.page || 1,
              limit: params.limit || 20,
              status: params.status ?? 'all',
              providerId: params.providerId,
            }
          : { status: 'all' },
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ topups: BankTopup[] }>),
      providesTags: (result) =>
        result
          ? [
              ...result.topups.map(({ id }) => ({ type: 'BankTopup' as const, id })),
              { type: 'BankTopup', id: 'LIST' },
            ]
          : [{ type: 'BankTopup', id: 'LIST' }],
    }),

    getTopup: builder.query<TopupDetailResponse, string>({
      query: (id) => `/balance/top-ups/${id}`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<TopupDetailResponse>),
      providesTags: (_result, _error, id) => [{ type: 'BankTopup', id }],
    }),

    recordDirectTopup: builder.mutation<RecordDirectResponse, RecordDirectRequest>({
      query: (data) => ({
        url: '/balance/top-ups',
        method: 'POST',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<RecordDirectResponse>),
      invalidatesTags: (_result, _error, { providerId }) => [
        { type: 'BankTopup', id: 'LIST' },
        { type: 'Balance', id: providerId },
        { type: 'Balance', id: 'LIST' },
        { type: 'LedgerEntry', id: 'LIST' },
        'Dashboard',
        'Report',
      ],
    }),

    recordTopup: builder.mutation<RecordTopupResponse, { id: string; data: RecordTopupRequest }>({
      query: ({ id, data }) => ({
        url: `/balance/top-ups/${id}/record`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<RecordTopupResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'BankTopup', id },
        { type: 'BankTopup', id: 'LIST' },
        { type: 'Balance', id: 'LIST' },
        { type: 'LedgerEntry', id: 'LIST' },
        'Dashboard',
        'Report',
      ],
    }),

    rejectTopup: builder.mutation<RejectTopupResponse, { id: string; data: RejectTopupRequest }>({
      query: ({ id, data }) => ({
        url: `/balance/top-ups/${id}/reject`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<RejectTopupResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'BankTopup', id },
        { type: 'BankTopup', id: 'LIST' },
        { type: 'Balance', id: 'LIST' },
        'Dashboard',
      ],
    }),

    // ============================================================================
    // Commission
    // ============================================================================
    getCommission: builder.query<CommissionRate, void>({
      query: () => '/commission',
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<CommissionRate>),
      providesTags: ['Commission'],
    }),

    updateCommission: builder.mutation<UpdateCommissionResponse, UpdateCommissionRequest>({
      query: (data) => ({
        url: '/commission',
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<UpdateCommissionResponse>),
      invalidatesTags: ['Commission', { type: 'Balance', id: 'LIST' }, 'Dashboard'],
    }),

    // ============================================================================
    // Reconciliation
    // ============================================================================
    getReconciliation: builder.query<ReconciliationReport, void>({
      query: () => '/balance/reconciliation',
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<ReconciliationReport>),
      providesTags: ['Balance', 'LedgerEntry'],
    }),

    // ============================================================================
    // Reports
    // ============================================================================
    getOverviewReport: builder.query<OverviewReport, OverviewQueryParams>({
      query: (params) => ({
        url: '/reports/overview',
        params,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<OverviewReport>),
      providesTags: ['Report'],
    }),

    getBookingsReport: builder.query<BookingsReport, SeriesQueryParams>({
      query: (params) => ({
        url: '/reports/bookings',
        params,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<BookingsReport>),
      providesTags: ['Report'],
    }),

    getRevenueReport: builder.query<RevenueReport, SeriesQueryParams>({
      query: (params) => ({
        url: '/reports/revenue',
        params,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<RevenueReport>),
      providesTags: ['Report'],
    }),

    getTopServicesReport: builder.query<TopServicesReport, TopQueryParams>({
      query: (params) => ({
        url: '/reports/top-services',
        params,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<TopServicesReport>),
      providesTags: ['Report'],
    }),

    getTopProvidersReport: builder.query<TopProvidersReport, TopQueryParams>({
      query: (params) => ({
        url: '/reports/top-providers',
        params,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<TopProvidersReport>),
      providesTags: ['Report'],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetProvidersQuery,
  useGetProviderQuery,
  useAdjustBalanceMutation,
  useGetLedgerQuery,
  useGetTopupsQuery,
  useGetTopupQuery,
  useRecordDirectTopupMutation,
  useRecordTopupMutation,
  useRejectTopupMutation,
  useGetCommissionQuery,
  useUpdateCommissionMutation,
  useGetReconciliationQuery,
  useGetOverviewReportQuery,
  useGetBookingsReportQuery,
  useGetRevenueReportQuery,
  useGetTopServicesReportQuery,
  useGetTopProvidersReportQuery,
} = financeApi
