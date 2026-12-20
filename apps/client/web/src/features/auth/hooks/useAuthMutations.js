'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { AUTH_ROUTES } from '../constants';
import { authApi } from '../services/auth-api';
import { resetSessionCache } from '@/lib/query/policy.mjs';
import { flowStore } from '../store/flow-store';

export const useRegister = () => useMutation({ mutationFn: authApi.register });
export const useLogin = () => useMutation({ mutationFn: authApi.login });
export const useGoogleSignIn = () => useMutation({ mutationFn: authApi.googleSignIn });
export const useForgotPassword = () => useMutation({ mutationFn: authApi.forgotPassword });
export const useVerifyPasswordReset = () => useMutation({ mutationFn: authApi.verifyPasswordReset });
export const useResetPassword = () => useMutation({ mutationFn: authApi.resetPassword });
export const useRequestOtp = () => useMutation({ mutationFn: authApi.requestOtp });
export const useVerifyEmail = () => useMutation({ mutationFn: authApi.verifyEmail });

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const t = useTranslations("common.session");
  return useMutation({
    mutationFn: authApi.logout,
    onError: () => toast.error(t("logoutFailed")),
    onSuccess: async () => {
      await resetSessionCache(queryClient);
      flowStore.reset();
      router.replace(AUTH_ROUTES.login);
      router.refresh();
    },
  });
}
