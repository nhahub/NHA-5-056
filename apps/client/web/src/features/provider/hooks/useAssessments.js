'use client';

import { useQuery } from '@tanstack/react-query';
import { providerApi } from '../api/provider-api';
import { providerKeys } from '../api/query-keys';

/**
 * Interviews / practical exams the Admin scheduled. Loaded once the application needs an interview
 * (or after one), refreshed every 2 minutes and whenever the tab regains focus.
 */
export function useAssessments(enabled = true) {
  return useQuery({
    queryKey: providerKeys.assessments(),
    queryFn: providerApi.assessments,
    enabled,
    staleTime: 30_000,
    refetchInterval: enabled ? 120_000 : false,
    refetchOnWindowFocus: true,
  });
}
