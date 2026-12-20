/**
 * src/features/providers/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for provider applications.
 * Matches backend routes under /api/v1/provider-applications.
 */

import { baseApi } from '@/store/baseApi';
import { unwrapList, unwrapSingle, type ListEnvelope, type SingleEnvelope } from '@/lib/response';
import type {
  ProviderApplication,
  ProviderApplicationListParams,
  ProviderApplicationListResponse,
  ScheduleAssessmentRequest,
  UpdateAssessmentRequest,
  RejectApplicationRequest,
  RejectDocumentRequest,
  ProviderApplicationDetailResponse,
  ProviderApplicationDocument,
  ProviderApplicationInterview,
  DocumentDownloadUrl,
} from '../types';

export const providersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * GET /provider-applications
     * List provider applications with filters and pagination.
     * Requires 'providers' permission.
     */
    getProviderApplications: builder.query<ProviderApplicationListResponse, ProviderApplicationListParams>({
      query: (params) => ({
        url: '/provider-applications',
        params: {
          ...params,
          page: params.page || 1,
          limit: params.limit || 20,
        },
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ applications: ProviderApplication[] }>),
      providesTags: (result) =>
        result
          ? [
              ...result.applications.map(({ id }) => ({ type: 'ProviderApplication' as const, id })),
              { type: 'ProviderApplications', id: 'LIST' },
            ]
          : [{ type: 'ProviderApplications', id: 'LIST' }],
    }),

    /**
     * GET /provider-applications/:id
     * Get a single provider application with full details.
     * Requires 'providers' permission.
     */
    getProviderApplication: builder.query<ProviderApplicationDetailResponse, string>({
      query: (id) => `/provider-applications/${id}`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<ProviderApplicationDetailResponse>),
      providesTags: (_result, _error, id) => [{ type: 'ProviderApplication', id }],
    }),

    /**
     * PATCH /provider-applications/:id/start-review
     * Start reviewing an application (submitted -> under_review).
     * Requires 'providers' permission.
     */
    startReview: builder.mutation<ProviderApplicationDetailResponse, string>({
      query: (id) => ({
        url: `/provider-applications/${id}/start-review`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<ProviderApplicationDetailResponse>),
      invalidatesTags: (_result, _error, id) => [
        { type: 'ProviderApplication', id },
        { type: 'ProviderApplications', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /provider-applications/:id/require-interview
     * Require an interview (under_review -> interview_required).
     * Requires 'providers' permission.
     */
    requireInterview: builder.mutation<ProviderApplicationDetailResponse, string>({
      query: (id) => ({
        url: `/provider-applications/${id}/require-interview`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<ProviderApplicationDetailResponse>),
      invalidatesTags: (_result, _error, id) => [
        { type: 'ProviderApplication', id },
        { type: 'ProviderApplications', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /provider-applications/:id/approve
     * Approve an application (interview_required -> approved).
     * Requires 'providers' permission.
     */
    approveApplication: builder.mutation<ProviderApplicationDetailResponse, string>({
      query: (id) => ({
        url: `/provider-applications/${id}/approve`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<ProviderApplicationDetailResponse>),
      invalidatesTags: (_result, _error, id) => [
        { type: 'ProviderApplication', id },
        { type: 'ProviderApplications', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /provider-applications/:id/reject
     * Reject an application (under_review | interview_required -> rejected).
     * Requires 'providers' permission.
     */
    rejectApplication: builder.mutation<ProviderApplicationDetailResponse, { id: string; data: RejectApplicationRequest }>({
      query: ({ id, data }) => ({
        url: `/provider-applications/${id}/reject`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<ProviderApplicationDetailResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProviderApplication', id },
        { type: 'ProviderApplications', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /provider-applications/:id/account { active, reason }
     * Suspend (sign-in off, sessions end, left out of every list and match) or reactivate the provider's account.
     * The reason is stored in the audit log. Requires 'providers' permission.
     */
    setProviderAccount: builder.mutation<ProviderApplicationDetailResponse, { id: string; data: { active: boolean; reason: string } }>({
      query: ({ id, data }) => ({
        url: `/provider-applications/${id}/account`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<ProviderApplicationDetailResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProviderApplication', id },
        { type: 'ProviderApplications', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /provider-applications/:id/documents/:docId/approve
     * Approve a document.
     * Requires 'providers' permission.
     */
    approveDocument: builder.mutation<{ status: string; data: { document: ProviderApplicationDocument } }, { id: string; docId: string }>({
      query: ({ id, docId }) => ({
        url: `/provider-applications/${id}/documents/${docId}/approve`,
        method: 'PATCH',
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProviderApplication', id },
        { type: 'ProviderApplications', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /provider-applications/:id/documents/:docId/reject
     * Reject a document.
     * Requires 'providers' permission.
     */
    rejectDocument: builder.mutation<{ status: string; data: { document: ProviderApplicationDocument } }, { id: string; docId: string; data: RejectDocumentRequest }>({
      query: ({ id, docId, data }) => ({
        url: `/provider-applications/${id}/documents/${docId}/reject`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProviderApplication', id },
        { type: 'ProviderApplications', id: 'LIST' },
      ],
    }),

    /**
     * GET /provider-applications/:id/documents/:docId/download-url
     * Returns a SHORT-LIVED presigned URL the browser uses to fetch the file straight from object storage.
     * The frontend never builds the URL itself; the backend owns authorization and URL generation.
     * Requires 'providers' permission.
     */
    requestIdentitySelfie: builder.mutation<{ url: string; expiresIn: number }, string>({
      query: (id) => ({ url: `/provider-applications/${id}/identity-selfie`, method: 'POST' }),
      transformResponse: (response: unknown) => unwrapSingle(response as SingleEnvelope<{ url: string; expiresIn: number }>),
    }),
    getDocumentDownloadUrl: builder.query<DocumentDownloadUrl, { id: string; docId: string }>({
      query: ({ id, docId }) => `/provider-applications/${id}/documents/${docId}/download-url`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<DocumentDownloadUrl>),
    }),

    /**
     * POST /provider-applications/:id/interviews
     * Schedule an interview.
     * Requires 'providers' permission.
     */
    scheduleInterview: builder.mutation<{ status: string; data: { interview: ProviderApplicationInterview } }, { id: string; data: ScheduleAssessmentRequest }>({
      query: ({ id, data }) => ({
        url: `/provider-applications/${id}/interviews`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProviderApplication', id },
        { type: 'ProviderApplications', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /provider-applications/:id/interviews/:itemId
     * Update an interview.
     * Requires 'providers' permission.
     */
    updateInterview: builder.mutation<{ status: string; data: { interview: ProviderApplicationInterview } }, { id: string; itemId: string; data: UpdateAssessmentRequest }>({
      query: ({ id, itemId, data }) => ({
        url: `/provider-applications/${id}/interviews/${itemId}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProviderApplication', id },
        { type: 'ProviderApplications', id: 'LIST' },
      ],
    }),

    /**
     * POST /provider-applications/:id/interviews/:itemId/reschedule
     * Reschedule an interview.
     * Requires 'providers' permission.
     */
    rescheduleInterview: builder.mutation<{ status: string; data: { interview: ProviderApplicationInterview; previous: ProviderApplicationInterview } }, { id: string; itemId: string; data: UpdateAssessmentRequest }>({
      query: ({ id, itemId, data }) => ({
        url: `/provider-applications/${id}/interviews/${itemId}/reschedule`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProviderApplication', id },
        { type: 'ProviderApplications', id: 'LIST' },
      ],
    }),
  }),
});

export const {
  useGetProviderApplicationsQuery,
  useGetProviderApplicationQuery,
  useStartReviewMutation,
  useRequireInterviewMutation,
  useApproveApplicationMutation,
  useRejectApplicationMutation,
  useApproveDocumentMutation,
  useRejectDocumentMutation,
  useGetDocumentDownloadUrlQuery,
  useLazyGetDocumentDownloadUrlQuery,
  useRequestIdentitySelfieMutation,
  useScheduleInterviewMutation,
  useUpdateInterviewMutation,
  useRescheduleInterviewMutation,
  useSetProviderAccountMutation,
} = providersApi;