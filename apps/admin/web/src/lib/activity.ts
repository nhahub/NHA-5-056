/**
 * src/lib/activity.ts
 * ------------------------------------------------------------------
 * When the person last used the admin (click, key, wheel, touch, scroll).
 *
 * The session ends after a period without activity (SESSION_POLICY in the Admin API), and only API calls used to count
 * as activity: reading a long page or filling a form for a while signed people out. Each token refresh now reports
 * how long ago the person last used the page (X-Admin-Idle-Seconds), and the server counts that moment. A tab that is
 * merely left open reports nothing new, so the idle timeout still ends sessions nobody is using.
 *
 * Shared by every open admin tab through localStorage. Only a timestamp is stored, never a token.
 */

const STORAGE_KEY = 'tabibi_admin_last_activity'
// The shared copy is written at most this often; the tab's own value is always current.
const SAVE_EVERY_MS = 15_000
const EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const

let lastActivityAt = 0
let lastSavedAt = 0

function readShared(): number {
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY))
    return Number.isFinite(value) && value > 0 ? value : 0
  } catch {
    return 0
  }
}

/** Record that the person is using the page now. */
export function noteActivity(now = Date.now()) {
  lastActivityAt = now
  if (now - lastSavedAt < SAVE_EVERY_MS) return
  lastSavedAt = now
  try {
    window.localStorage.setItem(STORAGE_KEY, String(now))
  } catch {
    // Storage disabled: this tab still reports its own activity.
  }
}

/** Seconds since the person last used the admin in any tab, or null when there was no input yet. */
export function secondsSinceActivity(now = Date.now()): number | null {
  const latest = Math.max(lastActivityAt, typeof window === 'undefined' ? 0 : readShared())
  if (!latest) return null
  return Math.max(0, Math.floor((now - latest) / 1000))
}

/** Listen for input anywhere on the page. Returns the function that stops listening. */
export function trackActivity(): () => void {
  if (typeof window === 'undefined') return () => {}
  const onActivity = () => noteActivity()
  for (const type of EVENTS) window.addEventListener(type, onActivity, { capture: true, passive: true })
  return () => {
    for (const type of EVENTS) window.removeEventListener(type, onActivity, { capture: true })
  }
}
