'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requestsApi } from '../services/requests-api';

export const patientRequestKeys = {
  all: ['patient-requests'],
  list: (filters = {}) => ['patient-requests', 'list', filters],
  detail: id => ['patient-requests', 'detail', id],
  offers: id => ['patient-requests', 'offers', id],
  offer: (id, offerId) => ['patient-requests', 'offers', id, offerId],
};

export function useMyPatientRequests(filters = {}, enabled = true) {
  return useQuery({
    queryKey: patientRequestKeys.list(filters),
    queryFn: ({ signal }) => requestsApi.listMyRequests(filters, signal),
    refetchInterval: 20_000,
    enabled,
    staleTime: 15_000,
  });
}

export function useCreatePublicRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => requestsApi.createPublicRequest(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: patientRequestKeys.all });
      queryClient.invalidateQueries({ queryKey: ['patient'] });
    },
  });
}

export function useCreateDirectRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => requestsApi.createDirectRequest(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: patientRequestKeys.all });
      queryClient.invalidateQueries({ queryKey: ['patient'] });
    },
  });
}

export function useCancelPatientRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => requestsApi.cancelRequest(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: patientRequestKeys.all });
      queryClient.invalidateQueries({ queryKey: ['patient'] });
    },
  });
}

export function usePatientRequestDetail(id) {
  return useQuery({ queryKey: patientRequestKeys.detail(id), queryFn: ({ signal }) => requestsApi.detail(id, signal), enabled: Boolean(id), refetchInterval: 20_000 });
}

export function usePatientOffers(id, enabled = true) {
  return useQuery({ queryKey: patientRequestKeys.offers(id), queryFn: ({ signal }) => requestsApi.offers(id, signal), enabled: Boolean(id) && enabled, refetchInterval: 20_000 });
}

export function usePatientOfferDetail(id, offerId) {
  return useQuery({ queryKey: patientRequestKeys.offer(id, offerId), queryFn: ({ signal }) => requestsApi.offer(id, offerId, signal), enabled: Boolean(id && offerId), refetchInterval: 20_000 });
}

export function useSelectPatientOffer(id) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: offerId => requestsApi.select(id, offerId), retry: false,
    onSettled: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: patientRequestKeys.all }),
        qc.invalidateQueries({ queryKey: ['booking'] }),
        qc.invalidateQueries({ queryKey: ['patient'] }),
      ]);
    },
  });
}

/** Decline the provider's counter-proposal (direct request). */
export function useDeclineCounterOffer(id) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: offerId => requestsApi.declineOffer(id, offerId), retry: false,
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: patientRequestKeys.all }),
      qc.invalidateQueries({ queryKey: ['patient'] }),
    ]),
  });
}
