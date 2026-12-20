/**
 * src/features/staff/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for staff management.
 * Matches backend routes under /api/v1/staff.
 *
 * Endpoints are injected into the shared `baseApi` so they reuse the app's single cache, the
 * in-memory Bearer token and the 401 single-flight refresh (see store/baseApi.ts).
 */

import { baseApi } from '@/store/baseApi';
import { unwrapList, unwrapSingle, type ListEnvelope, type SingleEnvelope } from '@/lib/response';
import type {
  Staff,
  StaffListParams,
  StaffListResponse,
  CreateStaffRequest,
  UpdatePermissionsRequest,
  UpdateRoleRequest,
  DeactivateStaffRequest,
  ReactivateStaffRequest,
  ResetMfaRequest,
  StaffDetailResponse,
} from '../types';

export const staffApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * GET /staff
     * List staff members with filters and pagination.
     * Only owner and super-admins. Only shows staff below your own role.
     */
    getAllStaff: builder.query<StaffListResponse, StaffListParams>({
      query: (params) => ({
        url: '/staff',
        params: {
          ...params,
          page: params.page || 1,
          limit: params.limit || 20,
        },
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ staff: Staff[] }>),
      providesTags: (result) =>
        result
          ? [
              ...result.staff.map(({ id }) => ({ type: 'Staff' as const, id })),
              { type: 'Staff', id: 'LIST' },
            ]
          : [{ type: 'Staff', id: 'LIST' }],
    }),

    /**
     * GET /staff/:id
     * Get a single staff member.
     * Only owner and super-admins.
     */
    getStaff: builder.query<StaffDetailResponse, string>({
      query: (id) => `/staff/${id}`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<StaffDetailResponse>),
      providesTags: (_result, _error, id) => [{ type: 'Staff', id }],
    }),

    /**
     * POST /staff
     * Create a new staff member.
     * Only owner and super-admins. Requires current password.
     */
    createStaff: builder.mutation<StaffDetailResponse, CreateStaffRequest>({
      query: (data) => ({
        url: '/staff',
        method: 'POST',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<StaffDetailResponse>),
      invalidatesTags: [{ type: 'Staff', id: 'LIST' }],
    }),

    /**
     * PATCH /staff/:id/permissions
     * Update staff permissions.
     * Only owner and super-admins. Requires current password.
     */
    updatePermissions: builder.mutation<StaffDetailResponse, { id: string; data: UpdatePermissionsRequest }>({
      query: ({ id, data }) => ({
        url: `/staff/${id}/permissions`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<StaffDetailResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Staff', id },
        { type: 'Staff', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /staff/:id/role
     * Update staff role.
     * Only owner and super-admins. Requires current password.
     */
    updateRole: builder.mutation<StaffDetailResponse, { id: string; data: UpdateRoleRequest }>({
      query: ({ id, data }) => ({
        url: `/staff/${id}/role`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<StaffDetailResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Staff', id },
        { type: 'Staff', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /staff/:id/deactivate
     * Deactivate a staff member.
     * Only owner and super-admins. Requires current password.
     */
    deactivateStaff: builder.mutation<StaffDetailResponse, { id: string; data: DeactivateStaffRequest }>({
      query: ({ id, data }) => ({
        url: `/staff/${id}/deactivate`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<StaffDetailResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Staff', id },
        { type: 'Staff', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /staff/:id/reactivate
     * Reactivate a staff member.
     * Only owner and super-admins. Requires current password.
     */
    reactivateStaff: builder.mutation<StaffDetailResponse, { id: string; data: ReactivateStaffRequest }>({
      query: ({ id, data }) => ({
        url: `/staff/${id}/reactivate`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<StaffDetailResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Staff', id },
        { type: 'Staff', id: 'LIST' },
      ],
    }),

    /**
     * PATCH /staff/:id/mfa/reset
     * Reset MFA for a staff member (lost phone).
     * Only owner and super-admins. Requires current password.
     */
    resetMfa: builder.mutation<StaffDetailResponse, { id: string; data: ResetMfaRequest }>({
      query: ({ id, data }) => ({
        url: `/staff/${id}/mfa/reset`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<StaffDetailResponse>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Staff', id },
        { type: 'Staff', id: 'LIST' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAllStaffQuery,
  useGetStaffQuery,
  useCreateStaffMutation,
  useUpdatePermissionsMutation,
  useUpdateRoleMutation,
  useDeactivateStaffMutation,
  useReactivateStaffMutation,
  useResetMfaMutation,
} = staffApi;
