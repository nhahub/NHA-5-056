'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { resetSessionCache } from '@/lib/query/policy.mjs';
import { ApiError } from '@/lib/api/client';
import { useRouter } from '@/i18n/navigation';
import { AUTH_ROUTES, INTENT_PROVIDER, ROLES } from '../constants';
import { authApi } from '../services/auth-api';
import { NEEDS_PROVIDER_ROLE, resolveRedirect } from '../utils/resolve-redirect';
import { useAuthFlow } from './useAuthFlow';
import { ME_QUERY_KEY } from './useMe';

/**
 * Runs after every successful sign-in or sign-up:
 * confirms the cookie session with the API, applies intent/returnTo, then routes.
 */
export function useFinishAuth() {
  const queryClient = useQueryClient();
  const router = useRouter();
  // Only stable values here, so the returned callback keeps its identity across step changes.
  const { intent, returnTo, go, celebrate, reset } = useAuthFlow();
  const t = useTranslations('auth');

  return useCallback(async () => {
    await resetSessionCache(queryClient);
    const user = await queryClient.fetchQuery({
      queryKey: ME_QUERY_KEY,
      queryFn: ({ signal }) => authApi.getMe({ signal, fresh: true }),
      staleTime: 0,
      retry: false,
    });
    if (!user) throw new ApiError({ status: 401, code: 'SESSION_NOT_ESTABLISHED' });

    if (intent === INTENT_PROVIDER && user.role === ROLES.PATIENT) {
      toast(t('toast.patientAccount'));
    }

    const target = resolveRedirect(user, { intent, returnTo });
    if (target === NEEDS_PROVIDER_ROLE || target === AUTH_ROUTES.role) {
      go(AUTH_ROUTES.role);
      return;
    }
    const safeTarget = typeof target === 'string' && target.startsWith('/') ? target : AUTH_ROUTES.login;

    await celebrate();
    reset();
    router.replace(safeTarget);
  }, [queryClient, router, intent, returnTo, go, celebrate, reset, t]);
}
