'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { providerApi } from '../api/provider-api';
import { providerKeys } from '../api/query-keys';

/** { providerApproved, application } — polled slowly while the application waits for the admin. */
export function useApplicationStatus(enabled = true) {
  return useQuery({
    queryKey: providerKeys.application(),
    queryFn: providerApi.applicationStatus,
    enabled,
    staleTime: 30_000,
    refetchInterval: enabled ? 60_000 : false,
  });
}

export function useSubmitApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: providerApi.submitApplication,
    onSuccess: (data) => {
      queryClient.setQueryData(providerKeys.application(), data);
      for (const queryKey of [providerKeys.profile(), providerKeys.application(), providerKeys.requirements(), providerKeys.verification()]) queryClient.invalidateQueries({ queryKey });
    },
  });
}
