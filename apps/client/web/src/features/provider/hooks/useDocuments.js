'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { providerApi } from '../api/provider-api';
import { providerKeys } from '../api/query-keys';

/** Required documents for the provider's profession, each with its status. Needs a profile first. */
export function useRequirements(enabled = true) {
  return useQuery({
    queryKey: providerKeys.requirements(),
    queryFn: providerApi.requirements,
    enabled,
    staleTime: 30_000,
    refetchInterval: enabled ? 60_000 : false,
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, file, expiresAt, replaceDocumentId, onProgress, signal }) => providerApi.uploadDocument({ type, file, expiresAt, replaceDocumentId }, { onProgress, signal }),
    onSettled: () => Promise.all([providerKeys.requirements(), providerKeys.application(), providerKeys.verification()].map(queryKey => queryClient.invalidateQueries({ queryKey }))),
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => providerApi.deleteDocument(id),
    onSettled: () => Promise.all([providerKeys.requirements(), providerKeys.application(), providerKeys.verification()].map(queryKey => queryClient.invalidateQueries({ queryKey }))),
  });
}
