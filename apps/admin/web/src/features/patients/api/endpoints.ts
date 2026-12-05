/**
 * src/features/patients/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for patients and patient verifications.
 */

import { baseApi } from '@/store/baseApi';
import { unwrapList, unwrapSingle, type ListEnvelope, type SingleEnvelope } from '@/lib/response';
import type {
  PatientListItem,
  PatientDetailResponse,
  PatientListParams,
  PatientListResponse,
  PatientVerificationListParams,
  PatientVerificationListItem,
  PatientVerificationListResponse,
  PatientVerificationDetailResponse,
  ApproveVerificationResponse,
  RejectVerificationRequest,
  RejectVerificationResponse,
} from '../types';

export const patientsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Patients list
    getPatients: builder.query<PatientListResponse, PatientListParams>({
      query: (params) => ({
        url: '/patients',
        params: {
          page: params.page || 1,
          limit: params.limit || 20,
          identityStatus: params.identityStatus,
          search: params.search || undefined,
        },
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ patients: PatientListItem[] }>),
      providesTags: (result) =>
        result
          ? [
              ...result.patients.map(({ id }) => ({ type: 'Patients' as const, id })),
              { type: 'Patients', id: 'LIST' },
            ]
          : [{ type: 'Patients', id: 'LIST' }],
    }),

    // Patient detail
    getPatient: builder.query<PatientDetailResponse, string>({
      query: (id) => `/patients/${id}`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<PatientDetailResponse>),
      providesTags: (_result, _error, id) => [{ type: 'Patients', id }],
    }),

    // Verifications list
    getVerifications: builder.query<PatientVerificationListResponse, PatientVerificationListParams>({
      query: (params) => ({
        url: '/patient-verifications',
        params: {
          page: params.page || 1,
          limit: params.limit || 20,
          status: params.status,
          search: params.search || undefined,
        },
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ verifications: PatientVerificationListItem[] }>),
      providesTags: (result) =>
        result
          ? [
              ...result.verifications.map(({ id }) => ({ type: 'Verifications' as const, id })),
              { type: 'Verifications', id: 'LIST' },
            ]
          : [{ type: 'Verifications', id: 'LIST' }],
    }),

    // Verification detail
    getVerification: builder.query<PatientVerificationDetailResponse, string>({
      query: (id) => `/patient-verifications/${id}`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<PatientVerificationDetailResponse>),
      providesTags: (_result, _error, id) => [{ type: 'Verifications', id }],
    }),

    // Approve verification
    approveVerification: builder.mutation<ApproveVerificationResponse, string>({
      query: (id) => ({
        url: `/patient-verifications/${id}/approve`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<ApproveVerificationResponse>),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Verifications', id },
        { type: 'Verifications', id: 'LIST' },
        { type: 'Patients' },
      ],
    }),

    // Reject verification
    rejectVerification: builder.mutation<RejectVerificationResponse, { id: string; data: RejectVerificationRequest }>({
      query: ({ id, data }) => ({
        url: `/patient-verifications/${id}/reject`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<RejectVerificationResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Verifications', id },
        { type: 'Verifications', id: 'LIST' },
        { type: 'Patients' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetPatientsQuery,
  useGetPatientQuery,
  useGetVerificationsQuery,
  useGetVerificationQuery,
  useApproveVerificationMutation,
  useRejectVerificationMutation,
} = patientsApi;