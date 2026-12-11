'use client';

import { useQuery } from '@tanstack/react-query';
import { authApi } from '../services/auth-api';

export const ME_QUERY_KEY = ['me'];

/** The single source of the current user on the client (null when signed out). */
export function useMe(options = {}) {
  return useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: ({ signal }) => authApi.getMe({ signal }),
    // SessionLifecycle handles active-session revalidation, expiry, and cross-tab login/logout signals.
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
    ...options,
  });
}
