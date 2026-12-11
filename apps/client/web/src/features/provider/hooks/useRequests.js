'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { providerApi } from '../api/provider-api';
import { providerKeys } from '../api/query-keys';

/** In-app notifications for now: refresh every 20s while the tab is visible. */
const POLL_MS = 20_000;

export function useMyRequests(enabled = true) {
  return useQuery({
    queryKey: providerKeys.requests(),
    queryFn: providerApi.myRequests,
    enabled,
    staleTime: 10_000,
    refetchInterval: enabled ? POLL_MS : false,
  });
}

export function useRequestDetails(id, { authoritative = false } = {}) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: providerKeys.request(id),
    queryFn: () => providerApi.requestDetails(id),
    enabled: Boolean(id),
    refetchInterval: authoritative ? POLL_MS : false,
    refetchOnWindowFocus: authoritative,
    staleTime: authoritative ? 0 : undefined,
    initialData: () => authoritative ? undefined : queryClient.getQueryData(providerKeys.requests())?.find((item) => item.id === id),
    initialDataUpdatedAt: () => authoritative ? undefined : queryClient.getQueryState(providerKeys.requests())?.dataUpdatedAt,
  });
}

/** What the patient shared for an active visit (care needs, allergies, medications, mobility) */
export function useCareInfo(id, { enabled = true } = {}) {
  return useQuery({
    queryKey: providerKeys.careInfo(id),
    queryFn: ({ signal }) => providerApi.careInfo(id, signal),
    enabled: Boolean(id) && enabled,
    staleTime: 60_000,
    retry: 1,
  });
}

/**
 * accept / reject / in_progress / completed — optimistic on the list, then synced with the server.
 * Pass feedback callbacks here (not to mutate): an accepted request leaves the inbox at once, and
 * TanStack Query skips mutate() callbacks of unmounted components.
 */
export function useRequestAction({ onSuccess: notifySuccess, onError: notifyError, serverConfirmed = false } = {}) {
  const queryClient = useQueryClient();
  const listKey = providerKeys.requests();

  return useMutation({
    mutationFn: ({ id, status, reason }) => providerApi.updateRequestStatus(id, status, reason),
    onMutate: async ({ id, status }) => {
      if (serverConfirmed) return null;
      await queryClient.cancelQueries({ queryKey: listKey });
      const previous = queryClient.getQueryData(listKey);
      queryClient.setQueryData(listKey, (list = []) => list.map((item) => (item.id === id ? { ...item, status } : item)));
      queryClient.setQueryData(providerKeys.request(id), (item) => (item ? { ...item, status } : item));
      return { previous };
    },
    onError: (error, variables, context) => {
      if (!serverConfirmed) queryClient.setQueryData(listKey, context?.previous);
      queryClient.invalidateQueries({ queryKey: providerKeys.request(variables.id) });
      notifyError?.(error, variables);
    },
    onSuccess: (updated, variables) => {
      if (!serverConfirmed && updated?.id) queryClient.setQueryData(providerKeys.request(variables.id), updated);
      notifySuccess?.(updated, variables);
    },
    onSettled: () => {
      const refresh = Promise.all([
        queryClient.invalidateQueries({ queryKey: listKey }),
        queryClient.invalidateQueries({ queryKey: providerKeys.schedule() }),
        queryClient.invalidateQueries({ queryKey: ['booking'] }),
        queryClient.invalidateQueries({ queryKey: providerKeys.profile() }),
      ]);
      if (serverConfirmed) return refresh;
    },
  });
}
