// The backend is the sole authority on timeout length and deadline. No browser wall clock is trusted.
export const ACTIVITY_INTERVAL_MS = 5_000;
export const ACTIVITY_MAX_AGE_MS = 8_000;
export const STATUS_INTERVAL_MS = 30_000;
export function snapshotSession(session, receivedAt, wallAt = receivedAt) {
  const idle = Date.parse(session?.idleExpiresAt);
  const absolute = Date.parse(session?.credentialExpiresAt);
  const serverNow = Date.parse(session?.serverNow);
  if (!session?.id || ![idle, absolute, serverNow, receivedAt, wallAt].every(Number.isFinite) || !Number.isFinite(session.idleTimeoutMs) || session.idleTimeoutMs <= 0) throw new Error('Invalid session deadline response.');
  return { id: session.id, remainingAtReceipt: Math.max(0, Math.min(idle, absolute) - serverNow), receivedAt, wallAt, idleExpiresAt: idle };
}
export function remainingMs(snapshot, monotonicNow, wallNow = monotonicNow) {
  // Wall-clock jumps are only a prompt to ask the server; they never authorize or expire a session.
  return Math.max(0, snapshot.remainingAtReceipt - Math.max(0, monotonicNow - snapshot.receivedAt, wallNow - snapshot.wallAt));
}
export function isMeaningfulActivity(event) {
  return event.isTrusted === true && ['pointerdown', 'click', 'keydown', 'input', 'wheel', 'touchstart', 'touchmove'].includes(event.type) && !event.repeat;
}
export function isRecentActivity(activityAt, now) {
  return activityAt != null && now >= activityAt && now - activityAt <= ACTIVITY_MAX_AGE_MS;
}
export function sessionLoginUrl(pathname, search = '', reason = 'expired') {
  const english = /^\/en(?:\/|$)/.test(pathname);
  const path = pathname.replace(/^\/(?:en|ar)(?=\/|$)/, '') || '/';
  if (/^\/auth(?:\/|$)/.test(path)) return null;
  const params = new URLSearchParams({ session: reason });
  if (/^\/provider(?:\/|$)/.test(path)) params.set('intent', 'provider');
  if (path.startsWith('/') && !path.startsWith('//') && !path.includes('\\') && path.length + search.length <= 512) params.set('returnTo', path + search);
  return `${english ? '/en' : ''}/auth/login?${params}`;
}
