/**
 * usePatientVerification Hook
 * Manages identity verification submissions and history
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { patientProfileApi } from '../api/patient-profile-api';
import { patientProfileQueryKeys } from '../api/query-keys';

/**
 * Query: Get verification submissions
 * Returns: currentStatus + submissions (paginated) + pagination info
 */
export function usePatientVerificationsQuery({ page = 1, limit = 10 } = {}) {
  return useQuery({
    queryKey: patientProfileQueryKeys.verificationsList(page, limit),
    queryFn: ({ signal }) => patientProfileApi.getVerifications({ page, limit, signal }),
    staleTime: 0, // re-read persisted draft and staff decisions on entry
    retry: 1,
    networkMode: 'always',
  });
}

/**
 * Mutation: Submit identity verification
 * Requires: idDocumentId, selfieDocumentId (from document upload)
 * Validates: profile must be complete (fullName + dateOfBirth)
 */
export function useSubmitIdentityVerificationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data) => patientProfileApi.submitVerification(data),
    // the page shows the error by its code (patient.verification.errors.codes)
    onSuccess: () => {
      // Invalidate verifications list
      queryClient.invalidateQueries({ queryKey: patientProfileQueryKeys.verifications() });
      // Invalidate profile (to update identityStatus to pending)
      queryClient.invalidateQueries({ queryKey: patientProfileQueryKeys.profile() });
    },
  });
}

/**
 * Convenience hook: Get verifications + submit mutation + loading state
 * Usage:
 *   const { currentStatus, submissions, isPending, error, submitVerification } = usePatientVerification()
 *   submitVerification(data, { onSuccess: ..., onError: ... })
 */
export function usePatientVerification({ page = 1, limit = 10 } = {}) {
  const verificationsQuery = usePatientVerificationsQuery({ page, limit });
  const submitMutation = useSubmitIdentityVerificationMutation();

  return {
    // Verification data
    currentStatus: verificationsQuery.data?.currentStatus || 'none',
    aiAvailable: verificationsQuery.data?.aiAvailable === true,
    captureRequired: verificationsQuery.data?.captureRequired === true,
    backRequired: verificationsQuery.data?.backRequired === true,
    draft: verificationsQuery.data?.draft || null,
    submissions: verificationsQuery.data?.submissions || [],
    pagination: verificationsQuery.data?.pagination || {
      total: 0,
      page: 1,
      limit: 10,
      pages: 0,
    },

    // Loading states
    isPending: verificationsQuery.isPending,
    isLoading: verificationsQuery.isLoading,
    isError: verificationsQuery.isError,
    error: verificationsQuery.error,

    // Mutation function - pass through to mutate
    submitVerification: (data, options) => submitMutation.mutate(data, options),
    isSubmitting: submitMutation.isPending,
    submitError: submitMutation.error,

    // Refetch
    refetch: verificationsQuery.refetch,
  };
}
