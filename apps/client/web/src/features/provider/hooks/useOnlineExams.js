'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { providerApi } from '../api/provider-api';

export function useConfirmPractical() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (examId) => providerApi.confirmPractical(examId),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['provider', 'service-applications'] }), queryClient.invalidateQueries({ queryKey: ['provider', 'practical-assessments'] })]),
  });
}

export function useReschedulePractical() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ examId, reason, preferredTimes }) => providerApi.reschedulePractical(examId, { reason, preferredTimes }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['provider', 'service-applications'] }), queryClient.invalidateQueries({ queryKey: ['provider', 'practical-assessments'] })]),
  });
}
