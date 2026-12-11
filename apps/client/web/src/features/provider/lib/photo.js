import { DEFAULT_DEV_API_URL, resolveApiConfig } from '../../../lib/api/config.mjs';

/**
 * Provider photos come from the Client API: either an absolute URL (e.g. a CDN) or a path relative to the API
 * (e.g. "/uploads/avatars/x.webp"), which the browser reaches through the same-origin /api/v1 rewrite.
 * NEXT_PUBLIC_PHOTO_HOSTS lists CDN hosts that next/image may optimize (must match images.remotePatterns).
 */
const OPTIMIZED_HOSTS = (process.env.NEXT_PUBLIC_PHOTO_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

export function photoSrc(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  const value = url.trim();
  try {
    const parsed = new URL(value, 'https://tabibi.invalid');
    if (!['http:', 'https:'].includes(parsed.protocol) || value.startsWith('//')) return null;
    // provider photos (public) and patient photos (signed-in: the patient, or a provider who booked them) are both
    // served by the Client API; the browser always reaches them through the first-party /api/v1 proxy
    if (/^\/api\/profiles\/(?:patient-)?photo\/[a-f0-9]{24}$/i.test(parsed.pathname)) return `/api/v1${parsed.pathname.slice(4)}${parsed.search}`;
    if (/^\/profiles\/(?:patient-)?photo\/[a-f0-9]{24}$/i.test(parsed.pathname)) return `/api/v1${parsed.pathname}${parsed.search}`;
    const apiHost = (() => { try { return new URL(process.env.NEXT_PUBLIC_CLIENT_API_URL || DEFAULT_DEV_API_URL).hostname; } catch { return 'localhost'; } })();
    if (parsed.pathname.startsWith('/uploads/') && (!/^https?:\/\//i.test(value) || ['localhost', '127.0.0.1', apiHost].includes(parsed.hostname))) return `${parsed.pathname}${parsed.search}`;
    if (/^https?:\/\//i.test(value)) return value;
    if (/^\/api\/v1\/profiles\/(?:patient-)?photo\/[a-f0-9]{24}$/i.test(parsed.pathname)) return value;
    return null;
  } catch { return null; }
}

/**
 * Only CDN hosts listed in NEXT_PUBLIC_PHOTO_HOSTS go through the image optimizer.
 * API-relative photos are served as is: the API stores them already resized (512px WebP, see BACKEND_CONTRACT.md).
 */
export function canOptimizePhoto(src) {
  if (!src || src.startsWith('/')) return false;
  try {
    const url = new URL(src);
    return url.protocol === 'https:' && OPTIMIZED_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
}

/** Absolute URL for server-side use (OG image): relative paths are resolved against the Client API. */
export function absolutePhotoUrl(url) {
  const src = photoSrc(url);
  if (!src) return null;
  if (/^https?:\/\//i.test(src)) return src;
  const base = resolveApiConfig(process.env).baseUrl;
  if (src.startsWith('/api/v1/')) return `${base}${src.slice(7)}`;
  if (src.startsWith('/uploads/')) return `${base.replace(/\/api$/, '')}${src}`;
  return null;
}
