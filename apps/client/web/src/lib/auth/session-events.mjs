// No authentication credentials are stored or broadcast. Storage carries a change signal only.
export const SESSION_SIGNAL_KEY = 'tabibi-go:session-change:v1';
const listeners = new Set();
let currentId = null;
export function setCurrentSessionId(id) { currentId = id || null; }
export function browserSessionHeaders(path, headers) {
  const result = new Headers(headers);
  if (typeof window !== 'undefined' && currentId && (!path.startsWith('/auth/') || path === '/auth/logout')) result.set('X-Tabibi-Session-ID', currentId);
  return result;
}
export const SESSION_LOCK_NAME = 'tabibi-go:session-renew';
export function withSessionLock(fn, signal) {
  if (typeof navigator === 'undefined' || !navigator.locks?.request) return fn();
  if (signal) return navigator.locks.request(SESSION_LOCK_NAME, { signal }, fn);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Session operation is busy. Try again.', 'TimeoutError')), 8_000);
  return navigator.locks.request(SESSION_LOCK_NAME, { signal: controller.signal }, fn).finally(() => clearTimeout(timer));
}
export function isSessionCookieWrite(path) { return SESSION_START_PATHS.has(path) || path === '/auth/logout'; }
export function subscribeSessionEvents(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function emitSessionEvent(event) {
  if (typeof window === 'undefined') return;
  for (const listener of listeners) listener(event);
}
export function notifyOtherTabs(type) {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(SESSION_SIGNAL_KEY, JSON.stringify({ type, nonce: globalThis.crypto?.randomUUID?.() || `${Date.now()}:${Math.random()}` })); }
  catch { /* Storage can be disabled. Visibility and periodic server checks still work. */ }
}
const SESSION_START_PATHS = new Set(['/auth/login', '/auth/google', '/auth/otp/verify', '/auth/verify-email']);
export function observeSessionSuccess(path, response) {
  if (typeof window === 'undefined') return;
  if (SESSION_START_PATHS.has(path) && response?.data?.session?.id) {
    setCurrentSessionId(response.data.session.id);
    emitSessionEvent({ type: 'established', session: response.data.session });
    notifyOtherTabs('established');
  } else if (path === '/auth/logout') {
    setCurrentSessionId(null);
    emitSessionEvent({ type: 'logout' });
    notifyOtherTabs('logout');
  }
}
export function observeSessionError(error) {
  if (error?.code === 'SESSION_EXPIRED' || error?.code === 'SESSION_ENDED' || error?.code === 'SESSION_CHANGED' || (currentId && error?.code === 'UNAUTHORIZED')) emitSessionEvent({ type: 'revalidate' });
}
