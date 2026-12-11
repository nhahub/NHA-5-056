'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { requestApi } from '@/lib/api/client';
import { API_PROXY_PATH } from '@/lib/api/config.mjs';
import { resetSessionCache } from '@/lib/query/policy.mjs';
import { fetchMePayload } from '@/features/auth/services/auth-api';
import { adaptUser } from '@/features/auth/services/auth-endpoints';
import { ME_QUERY_KEY } from '@/features/auth/hooks/useMe';
import { tokens } from '@/components/ui/tokens';
import { createSessionCoordinator } from './session-coordinator.mjs';
import { isMeaningfulActivity, sessionLoginUrl } from './session-clock.mjs';
import { SESSION_SIGNAL_KEY, subscribeSessionEvents, notifyOtherTabs, setCurrentSessionId, withSessionLock } from './session-events.mjs';

const webHeaders = { 'X-Tabibi-Client': 'web' };
// AbortSignal.any/timeout are unavailable in older mobile Safari. Use the baseline AbortController.
async function withDeadline(signal, fn) {
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => controller.abort(new DOMException('Session check timed out', 'TimeoutError')), 8_000);
  try { if (signal?.aborted) abort(); return await fn(controller.signal); }
  finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}
const isWorkspace = path => /^\/(?:(?:ar|en)\/)?(?:patient|provider)(?:\/|$)/.test(path);

export function SessionLifecycle({ children }) {
  const client = useQueryClient();
  const t = useTranslations('common.session');
  const pathname = usePathname();
  const coordinator = useRef(null);
  const [blocked, setBlocked] = useState(false);
  const [ending, setEnding] = useState(false);
  const [booted, setBooted] = useState(false);
  const redirecting = useRef(false);

  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('session');
    if (/\/auth\/login\/?$/.test(window.location.pathname) && (reason === 'expired' || reason === 'ended')) {
      toast.info(t(reason === 'expired' ? 'expired' : 'ended'), { id: 'tabibi-session-ended' });
    }
  }, [pathname, t]);

  useEffect(() => {
    const visible = () => document.visibilityState !== 'hidden';
    const end = (reason, hadSession) => {
      if (redirecting.current || (!hadSession && !isWorkspace(window.location.pathname) && reason === 'guest')) return;
      const destination = sessionLoginUrl(window.location.pathname, window.location.search, reason === 'ended' ? 'ended' : 'expired');
      if (!destination) { if (hadSession) void resetSessionCache(client); return; }
      redirecting.current = true;
      setEnding(true);
      // A hard navigation clears stale RSC payloads and in-memory private state as well as Query cache.
      void resetSessionCache(client);
      notifyOtherTabs('expired');
      window.location.replace(destination);
    };
    let externalLogout = false;
    let hasSession = false;
    let initialBoot = true;
    const instance = createSessionCoordinator({
      read: async signal => {
        const fresh = !initialBoot;
        initialBoot = false;
        try {
          const response = await withDeadline(signal, bounded => fetchMePayload({ signal: bounded, fresh }));
          if (!response?.data?.user?.id || !response?.data?.session) throw new Error('Invalid session response.');
          externalLogout = false;
          const adapted = adaptUser(response);
          if (adapted) client.setQueryData(ME_QUERY_KEY, adapted);
          return { session: response.data.session };
        } catch (error) {
          if ((error?.status === 401 || error?.status === 403) && error.code !== 'SESSION_ORIGIN_REJECTED') {
            client.setQueryData(ME_QUERY_KEY, null);
            return { session: null, reason: externalLogout || error.code === 'SESSION_ENDED' ? 'ended' : error.code === 'SESSION_EXPIRED' ? 'expired' : 'guest' };
          }
          throw error;
        }
      },
      renew: async (id, signal) => {
        const response = await withDeadline(signal, bounded => requestApi(API_PROXY_PATH, '/auth/refresh', { method: 'POST', headers: { ...webHeaders, 'X-Tabibi-Session-Activity': '1', 'X-Tabibi-Session-ID': id }, signal: bounded }));
        if (!response?.data?.session) throw new Error('Invalid session renewal response.');
        return { session: response.data.session };
      },
      now: () => performance.now(),
      wallNow: () => Date.now(),
      schedule: (fn, ms) => window.setTimeout(fn, ms),
      cancel: id => window.clearTimeout(id),
      visible,
      lock: (fn, signal) => withDeadline(signal, bounded => withSessionLock(fn, bounded)),
      onEnd: end,
      onChange: snapshot => {
        hasSession = Boolean(snapshot?.id);
        setCurrentSessionId(snapshot?.id);
        setBooted(true);
      },
      onBlocked: setBlocked,
      onAccountChange: () => { if (!redirecting.current) { redirecting.current = true; setEnding(true); void resetSessionCache(client); window.location.reload(); } },
    });
    coordinator.current = instance;
    const activity = event => { if (isMeaningfulActivity(event)) instance.activity(); };
    const events = ['pointerdown', 'click', 'keydown', 'input', 'wheel', 'touchstart', 'touchmove'];
    for (const event of events) document.addEventListener(event, activity, { capture: true, passive: true });
    const resume = event => {
      // Do not re-hit /auth/me on focus/tab switches for confirmed unauthenticated guests.
      if (!hasSession) return;
      if (visible()) instance.revalidate({ discardActivity: true, fresh: event?.type === 'visibilitychange' || event?.persisted === true, confirm: event?.type === 'visibilitychange' || event?.persisted === true });
      else instance.hidden();
    };
    const storage = event => {
      if (event.key !== SESSION_SIGNAL_KEY) return;
      let type = null;
      try { type = JSON.parse(event.newValue)?.type ?? null; } catch { type = null; }
      externalLogout = type === 'logout';
      if (!hasSession && type !== 'established') return;
      void client.invalidateQueries({ queryKey: ME_QUERY_KEY });
      instance.revalidate({ discardActivity: true, fresh: true, allowHidden: true });
    };
    const unsubscribe = subscribeSessionEvents(event => {
      if (event.type === 'established') instance.established(event.session);
      else if (event.type === 'logout') instance.logout();
      else instance.revalidate({ allowHidden: true });
    });
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', resume);
    window.addEventListener('focus', resume);
    window.addEventListener('online', resume);
    window.addEventListener('storage', storage);
    instance.start();
    return () => {
      coordinator.current = null;
      instance.stop(); unsubscribe();
      for (const event of events) document.removeEventListener(event, activity, true);
      document.removeEventListener('visibilitychange', resume);
      for (const event of ['pageshow', 'focus', 'online']) window.removeEventListener(event, resume);
      window.removeEventListener('storage', storage);
    };
  }, [client]);

  if (ending) return <div className="p-6" role="status">{t('checking')}</div>;
  // Do not display a stale private workspace if the server cannot confirm its known expired deadline.
  if (blocked && booted && !/^\/(?:(?:ar|en)\/)?auth(?:\/|$)/.test(pathname || '')) return (
    <main className="mx-auto max-w-lg p-6" role="alert">
      <section className={`rounded-xl border p-6 ${tokens.surface} ${tokens.border}`}>
        <h1 className={`text-lg font-semibold ${tokens.text}`}>{t('unavailableTitle')}</h1>
        <p className={`mt-2 text-sm ${tokens.textSecondary}`}>{t('unavailableBody')}</p>
        <button type="button" className={`mt-4 rounded-lg px-4 py-2 ${tokens.primaryButton} ${tokens.focusRing}`} onClick={() => coordinator.current?.revalidate({ fresh: true })}>{t('retry')}</button>
      </section>
    </main>
  );
  return children;
}
