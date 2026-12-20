'use client';

/**
 * The patient's profile: one query (profile, private medical section, completion, booking gate) and the mutations
 * that change it. Every mutation answers with the whole profile, which replaces the cached one, and refreshes the
 * recommendations (they follow the profile).
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { patientProfileApi } from '../api/patient-profile-api';
import { patientProfileQueryKeys } from '../api/query-keys';

export function usePatientProfileQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: patientProfileQueryKeys.profile(),
    queryFn: ({ signal }) => patientProfileApi.getProfile({ signal }),
    staleTime: 60_000,
    // the identity review can finish in another tab or app: pick it up when the patient comes back
    refetchOnWindowFocus: true,
    retry: 1,
    enabled,
  });
}

function useProfileMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    retry: false,
    onSuccess: (data) => {
      queryClient.setQueryData(patientProfileQueryKeys.profile(), data);
      queryClient.invalidateQueries({ queryKey: patientProfileQueryKeys.recommendations() });
      queryClient.invalidateQueries({ queryKey: [...patientProfileQueryKeys.all, 'serviceProviders'] });
      queryClient.invalidateQueries({ queryKey: [...patientProfileQueryKeys.all, 'directory'] });
    },
  });
}

export const useUpdatePersonal = () => useProfileMutation((data) => patientProfileApi.updateProfile(data));
export const useUpdateMedical = () => useProfileMutation((data) => patientProfileApi.updateMedical(data));
export const useUploadPhoto = () => useProfileMutation(({ file, onProgress }) => patientProfileApi.uploadPhoto(file, { onProgress }));
export const useRemovePhoto = () => useProfileMutation(() => patientProfileApi.removePhoto());

/**
 * Convenience: the profile and the booking gate, plus the older updateProfile(data, callbacks) call
 */
export function usePatientProfile() {
  const profileQuery = usePatientProfileQuery();
  const update = useUpdatePersonal();
  const data = profileQuery.data;
  return {
    profile: data?.profile ?? null,
    medical: data?.medical ?? null,
    completion: data?.completion ?? null,
    completeness: data?.completeness ?? { percentage: 0, missingFields: [] },
    identityStatus: data?.identityStatus ?? 'none',
    bookingEligible: data?.bookingEligible ?? false,
    isPending: profileQuery.isPending,
    isError: profileQuery.isError,
    error: profileQuery.error,
    refetch: profileQuery.refetch,
    isUpdating: update.isPending,
    updateProfile: update.mutate,
  };
}

/** Services and providers that fit the patient (with reasons) */
export function usePatientRecommendations({ enabled = true } = {}) {
  return useQuery({
    queryKey: patientProfileQueryKeys.recommendations(),
    queryFn: ({ signal }) => patientProfileApi.recommendations({ signal }),
    staleTime: 60_000,
    enabled,
  });
}

/** One service's providers, ranked for the signed-in patient */
export function useRankedServiceProviders(idOrCode, filters, { enabled = true } = {}) {
  return useQuery({
    queryKey: patientProfileQueryKeys.serviceProviders(idOrCode, filters),
    queryFn: ({ signal }) => patientProfileApi.serviceProviders(idOrCode, filters, { signal }),
    enabled: Boolean(idOrCode) && enabled,
    staleTime: 15_000,
    placeholderData: (previous) => previous,
  });
}

/** The provider directory, ranked for the signed-in patient */
export function useRankedDirectory(filters, { enabled = true } = {}) {
  return useQuery({
    queryKey: patientProfileQueryKeys.directory(filters),
    queryFn: ({ signal }) => patientProfileApi.directory(filters, { signal }),
    enabled,
    staleTime: 15_000,
    placeholderData: (previous) => previous,
  });
}

/** The reviews this patient wrote */
export function useMyReviews(page) {
  return useQuery({
    queryKey: patientProfileQueryKeys.reviews(page),
    queryFn: ({ signal }) => patientProfileApi.reviews({ page, signal }),
    staleTime: 30_000,
    placeholderData: (previous) => previous,
  });
}
