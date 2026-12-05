/**
 * usePatientProfile Hook
 * Manages patient profile data, loading states, and mutations
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { patientProfileApi } from '../api/patient-profile-api';
import { patientProfileQueryKeys } from '../api/query-keys';
import { PROFILE_ERROR_CODES } from '../schemas/patient-profile-schemas';

/**
 * Query: Get patient profile
 * Returns: profile + completeness + identityStatus + bookingEligible
 */
export function usePatientProfileQuery() {
  return useQuery({
    queryKey: patientProfileQueryKeys.profile(),
    queryFn: ({ signal }) => patientProfileApi.getProfile({ signal }),
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: 1,
    networkMode: 'always',
  });
}

/**
 * Mutation: Update patient profile
 * Handles: fullName, dateOfBirth, gender, location, healthInfo
 * Respects: profile lock after identity verification
 */
export function useUpdatePatientProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data) => patientProfileApi.updateProfile(data),
    onSuccess: (updatedProfile) => {
      // Invalidate and refetch profile query
      queryClient.setQueryData(patientProfileQueryKeys.profile(), {
        ...updatedProfile,
      });
    },
    onError: (error) => {
      // Transform backend error codes to user-friendly messages
      if (error?.response?.data?.code && PROFILE_ERROR_CODES[error.response.data.code]) {
        error.message = PROFILE_ERROR_CODES[error.response.data.code];
      }
    },
  });
}

/**
 * Convenience hook: Get profile + update mutation + loading state
 * Usage:
 *   const { profile, completeness, identityStatus, bookingEligible, isPending, error, updateProfile } = usePatientProfile()
 *   updateProfile(data, { onSuccess: ..., onError: ... })
 */
export function usePatientProfile() {
  const profileQuery = usePatientProfileQuery();
  const updateMutation = useUpdatePatientProfileMutation();

  return {
    // Profile data
    profile: profileQuery.data?.profile || null,
    completeness: profileQuery.data?.completeness || { percentage: 0, missingFields: [] },
    identityStatus: profileQuery.data?.identityStatus || 'none',
    bookingEligible: profileQuery.data?.bookingEligible || false,

    // Loading states
    isPending: profileQuery.isPending,
    isLoading: profileQuery.isLoading,
    isError: profileQuery.isError,
    error: profileQuery.error,

    // Mutation function - pass through to mutate
    updateProfile: (data, options) => updateMutation.mutate(data, options),
    isUpdating: updateMutation.isPending,
    updateError: updateMutation.error,

    // Refetch
    refetch: profileQuery.refetch,
  };
}
