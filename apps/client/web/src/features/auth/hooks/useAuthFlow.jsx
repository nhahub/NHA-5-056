'use client';

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMounted } from '@/hooks/useMounted';
import { useRouter } from '@/i18n/navigation';
import { AUTH_ROUTES, INTENT_PROVIDER, SUCCESS_DELAY_MS } from '../constants';
import { flowStore } from '../store/flow-store';
import { safeReturnTo } from '../utils/safe-return-to';

const AuthFlowContext = createContext(null);

function sanitizeRoutePath(pathname) {
  return typeof pathname === 'string' && pathname.startsWith('/') ? pathname : AUTH_ROUTES.login;
}

export function AuthFlowProvider({ children }) {
  const data = useSyncExternalStore(flowStore.subscribe, flowStore.getSnapshot, flowStore.getServerSnapshot);
  const ready = useMounted();
  const router = useRouter();
  const searchParams = useSearchParams();

  // intent and returnTo live in the URL, so they survive every step and a refresh.
  const intent = searchParams.get('intent') === INTENT_PROVIDER ? INTENT_PROVIDER : null;
  const returnTo = safeReturnTo(searchParams.get('returnTo'));

  const [ui, setUi] = useState({ direction: 'forward', success: false, navCount: 0 });

  const hrefFor = useCallback(
    (pathname, extraQuery = {}) => ({
      pathname: sanitizeRoutePath(pathname),
      query: { ...(intent ? { intent } : {}), ...(returnTo ? { returnTo } : {}), ...extraQuery },
    }),
    [intent, returnTo],
  );

  const go = useCallback(
    (pathname, { replace = false, query } = {}) => {
      const safePath = sanitizeRoutePath(pathname);
      setUi((current) => ({ ...current, direction: 'forward', navCount: current.navCount + 1 }));
      const target = hrefFor(safePath, query);
      if (replace) router.replace(target);
      else router.push(target);
    },
    [router, hrefFor],
  );

  const back = useCallback(
    (pathname) => {
      const safePath = sanitizeRoutePath(pathname);
      setUi((current) => ({ ...current, direction: 'back', navCount: current.navCount + 1 }));
      router.push(hrefFor(safePath));
    },
    [router, hrefFor],
  );

  const celebrate = useCallback(
    () =>
      new Promise((resolve) => {
        setUi((current) => ({ ...current, success: true }));
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.setTimeout(resolve, reduce ? 150 : SUCCESS_DELAY_MS);
      }),
    [],
  );

  const value = useMemo(
    () => ({
      ...data,
      ready,
      intent,
      returnTo,
      ...ui,
      hrefFor,
      go,
      back,
      celebrate,
      update: flowStore.update,
      reset: flowStore.reset,
      setGoogleCredential: flowStore.setGoogleCredential,
      getGoogleCredential: flowStore.getGoogleCredential,
    }),
    [data, ready, intent, returnTo, ui, hrefFor, go, back, celebrate],
  );

  return <AuthFlowContext.Provider value={value}>{children}</AuthFlowContext.Provider>;
}

export function useAuthFlow() {
  const context = useContext(AuthFlowContext);
  if (!context) throw new Error('useAuthFlow must be used inside AuthFlowProvider');
  return context;
}
