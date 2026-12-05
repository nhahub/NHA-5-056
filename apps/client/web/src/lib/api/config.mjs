/** Shared URL contract: the browser never reads the private upstream URL. */
export const API_PROXY_PATH = '/api/v1';
export const DEFAULT_DEV_API_URL = 'http://localhost:5000/api';

export function resolveApiConfig(env) {
  const configured = env.CLIENT_API_URL?.trim() || env.NEXT_PUBLIC_CLIENT_API_URL?.trim();
  const raw = configured || (env.NODE_ENV === 'production' ? null : DEFAULT_DEV_API_URL);
  if (!raw) throw new Error('CLIENT_API_URL is required in production (absolute Client API URL ending in /api).');
  let url;
  try { url = new URL(raw); } catch { throw new Error('Invalid Client API URL: expected an absolute HTTP(S) URL ending in /api.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname.replace(/\/+$/, '') !== '/api') {
    throw new Error('Invalid Client API URL: expected an HTTP(S) origin followed by /api, without credentials, query or fragment.');
  }
  return { baseUrl: `${url.origin}/api`, origin: url.origin };
}

export function sessionCookieName(env) {
  const name = env.SESSION_COOKIE_NAME || 'jwt';
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) throw new Error('Invalid SESSION_COOKIE_NAME.');
  return name;
}

export function buildApiUrl(base, path, query) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || /[\\#\r\n]/.test(path)) {
    throw new Error('API path must be a relative endpoint beginning with one slash.');
  }
  const pathname = path.split('?')[0];
  if (pathname.split('/').some(segment => /^(?:\.|%2e){1,2}$/i.test(segment))) throw new Error('API path must not contain traversal segments.');
  const separator = path.indexOf('?');
  if (query == null) return `${base}${path}`;
  const params = new URLSearchParams(separator < 0 ? '' : path.slice(separator + 1));
  const entries = query instanceof URLSearchParams ? query.entries() : Object.entries(query);
  if (query instanceof URLSearchParams) {
    for (const key of new Set(query.keys())) params.delete(key);
  }
  for (const [key, value] of entries) {
    if (!(query instanceof URLSearchParams)) params.delete(key);
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== null && item !== undefined) params.append(key, String(item));
    }
  }
  return `${base}${pathname}${params.size ? `?${params}` : ''}`;
}

/** Canonical web origin, never used for the private Client API upstream. */
export function resolveSiteUrl(siteUrl, legacyUrl, nodeEnv) {
  const raw = siteUrl?.trim() || legacyUrl?.trim() || (nodeEnv === 'production' ? null : 'http://localhost:3000');
  if (!raw) throw new Error('NEXT_PUBLIC_SITE_URL (or legacy NEXT_PUBLIC_APP_URL) is required in production.');
  let url;
  try { url = new URL(raw); } catch { throw new Error('Invalid site URL: expected an absolute HTTP(S) origin.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname.replace(/\/+$/, '')) {
    throw new Error('Invalid site URL: expected an HTTP(S) origin without credentials, path, query or fragment.');
  }
  return url.origin;
}
