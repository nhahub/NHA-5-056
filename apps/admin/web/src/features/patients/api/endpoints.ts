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
  PatientMedicalResponse,
  PatientAccountRequest,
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

    // The private medical section ('medical' permission). Every read is written to the audit log, so it is fetched
    // only when the tab is opened and is not kept in the cache once the tab closes.
    getPatientMedical: builder.query<PatientMedicalResponse, string>({
      query: (id) => `/patients/${id}/medical`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<PatientMedicalResponse>),
      keepUnusedDataFor: 0,
      providesTags: (_result, _error, id) => [{ type: 'Patient', id: `medical:${id}` }],
    }),

    // Vouch for the medical section as it is now (it shows as "medically reviewed" until the patient edits it)
    reviewPatientMedical: builder.mutation<PatientMedicalResponse, { id: string; note?: string }>({
      query: ({ id, note }) => ({ url: `/patients/${id}/medical/review`, method: 'POST', body: { note: note || undefined } }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<PatientMedicalResponse>),
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(patientsApi.util.upsertQueryData('getPatientMedical', id, data));
        } catch {
          // the error is shown by the caller
        }
      },
    }),

    // Suspend (sign-in off, sessions end at once) or reactivate a patient's account; the reason goes to the audit log
    setPatientAccount: builder.mutation<PatientDetailResponse, { id: string; data: PatientAccountRequest }>({
      query: ({ id, data }) => ({ url: `/patients/${id}/account`, method: 'PATCH', body: data }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<PatientDetailResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Patients', id },
        { type: 'Patients', id: 'LIST' },
      ],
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
  useGetPatientMedicalQuery,
  useReviewPatientMedicalMutation,
  useSetPatientAccountMutation,
} = patientsApi;