import { ACTIVITY_INTERVAL_MS, ACTIVITY_MAX_AGE_MS, STATUS_INTERVAL_MS, isRecentActivity, remainingMs, snapshotSession } from './session-clock.mjs';

/** One coordinator per app root. Read-only checks never renew the server session.
 * All clocks, I/O and callbacks are injectable for isolated deterministic tests.
 */
export function createSessionCoordinator({ read, renew, now, wallNow = now, schedule, cancel, visible, lock = fn => fn(), onEnd, onChange, onBlocked, onRenewed, onAccountChange }) {
  let snapshot = null, stopped = false, busy = false, generation = 0;
  let pendingRead = false, pendingActivity = null, lastRenew = -Infinity, nextRead = 0, knownGuest = false;
  let timer = null, abort = null, blocked = false, retryAfter = 0, requireConfirmation = false, forceRead = false;
  const setBlocked = value => { if (blocked !== value) { blocked = value; onBlocked(value); } };
  function plan() {
    if (timer != null) cancel(timer);
    timer = null;
    if (stopped || !visible() || busy) return;
    const current = now();
    let delay = Math.max(0, nextRead - current);
    if (snapshot && !blocked) delay = Math.min(delay, remainingMs(snapshot, current, wallNow()));
    if (isRecentActivity(pendingActivity, current)) delay = Math.min(delay, Math.max(0, lastRenew + ACTIVITY_INTERVAL_MS - current), Math.max(0, pendingActivity + ACTIVITY_MAX_AGE_MS - current));
    if (retryAfter > current) delay = Math.max(delay, retryAfter - current);
    if (Number.isFinite(delay)) timer = schedule(() => { timer = null; void drain(); }, Math.max(10, delay));
  }
  function accept(session, { local = false } = {}) {
    const next = snapshotSession(session, now(), wallNow());
    const previous = snapshot;
    snapshot = next;
    knownGuest = false;
    retryAfter = 0;
    requireConfirmation = false;
    nextRead = now() + STATUS_INTERVAL_MS;
    setBlocked(false);
    onChange(next);
    if (previous && previous.id !== next.id && !local) {
      pendingActivity = null;
      onAccountChange();
    }
  }
  function invalidateWork() {
    generation += 1;
    abort?.abort();
    pendingActivity = null;
    pendingRead = false;
    forceRead = false;
    retryAfter = 0;
  }
  function end(reason) {
    const hadSession = Boolean(snapshot);
    snapshot = null;
    knownGuest = true;
    pendingActivity = null;
    nextRead = Infinity;
    pendingRead = false;
    forceRead = false;
    requireConfirmation = false;
    setBlocked(false);
    onChange(null);
    // No redirect for a public guest. The UI also handles a protected route's initial rejection.
    onEnd(reason, hadSession);
  }
  async function drain() {
    if (stopped || busy || (!visible() && !forceRead)) return;
    const current = now();
    if (retryAfter > current) { plan(); return; }
    if (!isRecentActivity(pendingActivity, current)) pendingActivity = null;
    const due = snapshot && remainingMs(snapshot, current, wallNow()) <= 0;
    const mustRead = pendingRead || current >= nextRead || due || blocked;
    const canRenew = visible() && snapshot && !mustRead && pendingActivity != null && current >= lastRenew + ACTIVITY_INTERVAL_MS;
    if (!mustRead && !canRenew) { plan(); return; }
    busy = true;
    const run = generation;
    abort = new AbortController();
    const signal = abort.signal;
    const valid = () => !stopped && run === generation && !signal.aborted;
    const attemptedActivity = pendingActivity;
    try {
      if (mustRead) {
        pendingRead = false;
        forceRead = false;
        const result = await read(signal);
        if (!valid()) return;
        if (!result.session) { end(result.reason || 'guest'); return; }
        accept(result.session);
      } else {
        // Cross-tab locking is an optimization. Atomic server renewal is safe without Web Locks.
        const result = await lock(async () => {
          if (!valid() || !visible() || !snapshot || !isRecentActivity(attemptedActivity, now())) return null;
          return renew(snapshot.id, signal);
        }, signal);
        if (!valid()) return;
        if (pendingActivity === attemptedActivity) pendingActivity = null;
        if (result?.session) { lastRenew = now(); accept(result.session); onRenewed?.(); }
      }
    } catch (error) {
      if (!valid()) return;
      if (!mustRead && [401, 403, 409].includes(error?.status) && error?.code !== "SESSION_ORIGIN_REJECTED") {
        // The cookie may have changed in another tab. Verify the current session before redirecting.
        pendingRead = true;
        pendingActivity = null;
      } else {
        pendingActivity = null;
        retryAfter = now() + 5_000;
        nextRead = retryAfter;
        pendingRead = true;
        // Do not pretend a previously known deadline is valid if the server cannot confirm it.
        if (snapshot && (requireConfirmation || remainingMs(snapshot, now(), wallNow()) <= 0)) setBlocked(true);
      }
    } finally {
      busy = false;
      abort = null;
      if (!stopped) {
        if (pendingRead && now() >= retryAfter && (visible() || forceRead)) void drain();
        else plan();
      }
    }
  }
  return {
    start() { pendingRead = true; void drain(); },
    stop() { stopped = true; invalidateWork(); if (timer != null) cancel(timer); },
    activity() {
      if (stopped || !visible() || knownGuest || blocked) return;
      pendingActivity = now();
      void drain();
    },
    revalidate({ discardActivity = false, fresh = false, confirm = false, allowHidden = false } = {}) {
      if (fresh) invalidateWork();
      if (discardActivity) pendingActivity = null;
      if (confirm) {
        requireConfirmation = true;
        if (snapshot && remainingMs(snapshot, now(), wallNow()) <= 0) setBlocked(true);
      }
      if (allowHidden) forceRead = true;
      pendingRead = true;
      retryAfter = 0;
      void drain();
    },
    established(session) {
      invalidateWork();
      lastRenew = now();
      accept(session, { local: true });
      plan();
    },
    logout() {
      invalidateWork();
      snapshot = null;
      knownGuest = true;
      setBlocked(false);
      onChange(null);
      nextRead = Infinity;
      plan();
    },
    // A sleeping tab cannot use a suspended timer to extend its session.
    hidden() { pendingActivity = null; if (timer != null) cancel(timer); timer = null; },
  };
}
