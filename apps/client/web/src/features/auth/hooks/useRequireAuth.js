'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { usePathname, useRouter } from '@/i18n/navigation';
import { AUTH_ROUTES } from '../constants';
import { useMe } from './useMe';

/** Protects a client page: guests go to /auth and come back afterwards. */
export function useRequireAuth() {
  const { data: user, isPending } = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (isPending || user) return;
    const query = searchParams.toString();
    router.replace({
      pathname: AUTH_ROUTES.login,
      query: { returnTo: query ? `${pathname}?${query}` : pathname },
    });
  }, [isPending, user, pathname, searchParams, router]);

  return { user, isPending };
}
