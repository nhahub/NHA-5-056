import { routing } from '@/i18n/routing';

const LOCALE_PREFIX = new RegExp(`^/(${routing.locales.join('|')})(?=/|\\?|$)`);
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

/**
 * Accepts only same-origin relative paths that start with a single "/".
 * Rejects //host, /\host, absolute URLs, javascript:/data: and paths under /auth.
 * Returns the path without a locale prefix (navigation adds the active locale), or null.
 */
export function safeReturnTo(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512) return null;
  let path = value.trim();
  try {
    path = decodeURIComponent(path);
  } catch {
    return null;
  }
  if (CONTROL_CHARS.test(path)) return null;
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return null;

  path = path.replace(LOCALE_PREFIX, '') || '/';
  if (!path.startsWith('/')) path = `/${path}`;
  if (/^\/auth(\/|\?|$)/.test(path)) return null;
  return path;
}
