'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { providerApi } from '../api/provider-api';
import { providerKeys } from '../api/query-keys';

/** { email, profile } — or null when the provider hasn't created a profile yet. */
export function useProviderProfile() {
  return useQuery({ queryKey: providerKeys.profile(), queryFn: providerApi.myProfile, staleTime: 60_000, refetchInterval: 60_000 });
}

export function useProfessions() {
  return useQuery({ queryKey: providerKeys.professions(), queryFn: providerApi.professions, staleTime: 15_000, refetchOnMount: true, refetchOnWindowFocus: true });
}

function useProfileWrite(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      if (data?.profile) queryClient.setQueryData(providerKeys.profile(), (previous) => ({ ...previous, ...data }));
      // Profession changes change the required documents.
      for (const queryKey of [providerKeys.requirements(), providerKeys.application(), providerKeys.verification(), providerKeys.approvedServices(), ['provider','available-services'], ['booking','feed'], providerKeys.schedule(), ['public-catalog']]) queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** Create or complete the profile (POST /profiles/provider upserts). */
export function useSaveProfile() {
  return useProfileWrite(providerApi.saveProfile);
}

/** Partial updates: areas, availability, bio… (PUT /profiles/me). */
export function useUpdateProfile() {
  return useProfileWrite(providerApi.updateProfile);
}

export function useUploadPhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, onProgress }) => providerApi.uploadPhoto(file, { onProgress }),
    onSuccess: (data) => {
      if (data?.profile) queryClient.setQueryData(providerKeys.profile(), (previous) => ({ ...previous, ...data }));
      for (const queryKey of [providerKeys.profile(), providerKeys.requirements(), providerKeys.application(), ['public-catalog'], ['booking'], ['patient']]) {
        queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}

/** "متاح" switch: optimistic, rolls back on error. */
export function useAvailabilityToggle() {
  const queryClient = useQueryClient();
  const key = providerKeys.profile();
  return useMutation({
    mutationFn: (isAvailable) => providerApi.setAvailable(isAvailable),
    onMutate: async (isAvailable) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (data) => (data?.profile ? { ...data, profile: { ...data.profile, isAvailable } } : data));
      return { previous };
    },
    onError: (_error, _value, context) => queryClient.setQueryData(key, context?.previous),
    onSuccess: (data) => {
      if (typeof data?.isAvailable === 'boolean') queryClient.setQueryData(key, (previous) => previous?.profile ? { ...previous, profile: { ...previous.profile, isAvailable: data.isAvailable } } : previous);
    },
    onSettled: () => { queryClient.invalidateQueries({ queryKey: key }); queryClient.invalidateQueries({ queryKey: ['public-catalog'] }); queryClient.invalidateQueries({ queryKey: ['booking','feed'] }); queryClient.invalidateQueries({ queryKey: providerKeys.schedule() }); },
  });
}
