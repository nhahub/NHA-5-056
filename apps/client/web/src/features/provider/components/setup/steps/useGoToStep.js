'use client';

import { useRouter } from '@/i18n/navigation';
import { PROVIDER_ROUTES, setupStepRoute } from '../../../constants/routes';

/** After a step saves: go to the given step, or home when `null`. */
export function useGoToStep() {
  const router = useRouter();
  return (step) => router.push(step ? setupStepRoute(step) : PROVIDER_ROUTES.home);
}
