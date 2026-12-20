import { observeSessionSuccess, observeSessionError, browserSessionHeaders, isSessionCookieWrite, withSessionLock } from '../auth/session-events.mjs';
import { API_PROXY_PATH, buildApiUrl } from './config.mjs';

export class ApiError extends Error {
  constructor({ status, code, message, retryAfter, details } = {}) {
    super(message || `Request failed with status ${status ?? 0}`);
    this.name = 'ApiError';
    this.status = status ?? 0;
    this.code = code ?? null;
    this.retryAfter = retryAfter ?? null;
    this.details = details ?? null;
  }
}

function retryAfter(details, header) {
  const value = details?.retryAfter ?? header;
  if (value == null || value === '') return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, Math.ceil((date - Date.now()) / 1000)) : null;
}

/** Shared response decoder for fetch and progress-enabled XHR. No envelope assumptions. */
export function decodeApiResponse({ status, text, contentType = '', retryAfterHeader }) {
  let data = null;
  const jsonType = /(?:\/json|\+json)(?:\s*;|\s*$)/i.test(contentType);
  if (text) {
    if (jsonType || (!contentType && /^[\s]*[\[{]/.test(text))) {
      try { data = JSON.parse(text); }
      catch {
        if (status >= 200 && status < 300 && jsonType) {
          throw new ApiError({ status, code: 'INVALID_RESPONSE', message: 'Invalid API response.' });
        }
        data = text;
      }
    } else data = text;
  }
  if (status >= 200 && status < 300) {
    if (/^text\/html(?:;|$)/i.test(contentType)) throw new ApiError({ status, code: 'INVALID_RESPONSE', message: 'Unexpected HTML API response.' });
    return data;
  }
  const details = data && typeof data === 'object' ? data : null;
  const backendMessage = details?.message ?? details?.error?.message;
  throw new ApiError({
    status,
    code: details?.code ?? details?.errorCode ?? details?.error?.code,
    message: status < 500 && typeof backendMessage === 'string' ? backendMessage : undefined,
    retryAfter: retryAfter(details, retryAfterHeader),
    details: data,
  });
}

export function networkError(error, signal) {
  if (signal?.aborted) return signal.reason ?? new DOMException('Aborted', 'AbortError');
  if (error?.name === 'AbortError' || error?.name === 'TimeoutError') return error;
  return new ApiError({ status: 0, code: 'NETWORK_ERROR', message: 'Network error' });
}

/** Single transport used by browser and server wrappers. Explicit server base supplied by server-only module. */
export async function requestApi(base, path, { method = 'GET', body, signal, headers, query, cache = 'no-store', next, credentials = 'include' } = {}) {
  if (signal?.aborted) throw networkError(null, signal);
  const url = buildApiUrl(base, path, query);
  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has('accept')) requestHeaders.set('Accept', 'application/json');
  const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
  if (multipart) requestHeaders.delete('Content-Type');
  else if (body !== undefined && !requestHeaders.has('content-type')) requestHeaders.set('Content-Type', 'application/json');
  const payload = body === undefined || multipart ? body : JSON.stringify(body);
  let response, text;
  try {
    response = await fetch(url, {
      method, signal, credentials, headers: requestHeaders, body: payload,
      ...(next ? { next } : { cache }),
      redirect: 'error',
    });
    text = await response.text();
  } catch (error) { throw networkError(error, signal); }
  return decodeApiResponse({ status: response.status, text, contentType: response.headers.get('content-type') ?? '', retryAfterHeader: response.headers.get('retry-after') });
}

/** Browser calls always use the same-origin rewrite. No bearer tokens stored here. */
export async function apiRequest(path, options) {
  try {
    const perform = () => requestApi(API_PROXY_PATH, path, { ...options, headers: browserSessionHeaders(path, options?.headers) });
    const response = isSessionCookieWrite(path) ? await withSessionLock(perform, options?.signal) : await perform();
    observeSessionSuccess(path, response);
    return response;
  } catch (error) {
    observeSessionError(error);
    throw error;
  }
}
