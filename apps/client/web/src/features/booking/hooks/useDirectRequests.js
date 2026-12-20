'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { providerKeys } from '@/features/provider/api/query-keys';
import { directRequestsApi } from '../api/direct-requests-api';

const POLL = 20_000;

export const directRequestKeys = {
  all: ['booking', 'direct-requests'],
  list: (filters) => ['booking', 'direct-requests', 'list', filters],
  detail: (id) => ['booking', 'direct-requests', 'detail', id],
};

/** Direct requests sent to this provider. `enabled` follows the account (approved) like the other lists. */
export function useDirectRequests(filters = { scope: 'open' }, enabled = true) {
  return useQuery({
    queryKey: directRequestKeys.list(filters),
    queryFn: ({ signal }) => directRequestsApi.list(filters, signal),
    enabled,
    refetchInterval: POLL,
    staleTime: 10_000,
  });
}

export function useDirectRequest(id) {
  return useQuery({
    queryKey: directRequestKeys.detail(id),
    queryFn: ({ signal }) => directRequestsApi.detail(id, signal),
    enabled: Boolean(id),
    refetchInterval: POLL,
  });
}

function useAnswer(mutationFn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    retry: false,
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: directRequestKeys.all }),
        qc.invalidateQueries({ queryKey: ['booking'] }),
        qc.invalidateQueries({ queryKey: providerKeys.requests() }),
        qc.invalidateQueries({ queryKey: providerKeys.schedule() }),
      ]),
  });
}

export const useAcceptDirectRequest = () => useAnswer(({ id, body }) => directRequestsApi.accept(id, body));
export const useCounterDirectRequest = () => useAnswer(({ id, body }) => directRequestsApi.counter(id, body));
export const useDeclineDirectRequest = () => useAnswer(({ id, body }) => directRequestsApi.decline(id, body));
export const useWithdrawOffer = () => useAnswer(({ offerId }) => directRequestsApi.withdrawOffer(offerId));
