import { ApiError, apiRequest, decodeApiResponse, networkError } from '@/lib/api/client';
import { API_PROXY_PATH, buildApiUrl } from '@/lib/api/config.mjs';
import { browserSessionHeaders, observeSessionError } from '@/lib/auth/session-events.mjs';
import { createSseParser, payloadOf } from './sse';

const BASE = '/assistant';
// The server sends a comment every 10 s; this long without anything means the connection is gone
const SILENCE_MS = 40_000;

function data(result) {
  if (result?.success !== true) throw new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Invalid assistant response.' });
  return result.data;
}

/** Where the browser loads a chat photo or voice note (the owner's session cookie goes with it). */
export const fileUrl = (id) => buildApiUrl(API_PROXY_PATH, `${BASE}/files/${encodeURIComponent(id)}`);

export const assistantApi = {
  /** { enabled, reason?, files: ('image'|'audio')[] } */
  async status(signal) {
    return data(await apiRequest(`${BASE}/status`, { signal }));
  },
  /** { id, busy, messages: [{ id, role, text, cards, status, createdAt }] } */
  async conversation(signal) {
    return data(await apiRequest(`${BASE}/conversation`, { signal }));
  },
  async reset(locale) {
    return data(await apiRequest(`${BASE}/conversation`, { method: 'DELETE', body: { locale } }));
  },
  /** { action: { id, status, code }, message: { id, role, text, cards } } */
  async confirm(actionId, locale) {
    return data(await apiRequest(`${BASE}/actions/${encodeURIComponent(actionId)}/confirm`, { method: 'POST', body: { locale } }));
  },
  async cancel(actionId) {
    return data(await apiRequest(`${BASE}/actions/${encodeURIComponent(actionId)}/cancel`, { method: 'POST', body: {} }));
  },

  /**
   * Uploads one photo or voice note (XHR, for the progress bar). Resolves with { id, kind, mediaType, width, height,
   * durationMs }; rejects with ApiError (FILE_TOO_LARGE, FILE_TYPE, VOICE_TOO_LONG, RATE_LIMITED...).
   * @param {Blob} blob
   * @param {string} filename
   * @param {{ onProgress?: (fraction: number) => void, signal?: AbortSignal }} [options]
   */
  upload(blob, filename, { onProgress, signal } = {}) {
    const path = `${BASE}/files`;
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
      const xhr = new XMLHttpRequest();
      xhr.open('POST', buildApiUrl(API_PROXY_PATH, path));
      xhr.withCredentials = true;
      browserSessionHeaders(path, { Accept: 'application/json' }).forEach((value, key) => xhr.setRequestHeader(key, value));
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(event.loaded / event.total);
      };
      xhr.onload = () => {
        try {
          const result = decodeApiResponse({
            status: xhr.status,
            text: xhr.responseText,
            contentType: xhr.getResponseHeader('content-type') ?? '',
            retryAfterHeader: xhr.getResponseHeader('retry-after'),
          });
          resolve(data(result));
        } catch (error) {
          observeSessionError(error);
          reject(error);
        }
      };
      xhr.onerror = () => reject(networkError(new TypeError('Network error'), signal));
      xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));
      signal?.addEventListener('abort', () => xhr.abort(), { once: true });
      const form = new FormData();
      form.append('file', blob, filename);
      xhr.send(form);
    });
  },

  /**
   * Sends a message and reads the streamed answer. Resolves when the server says done; rejects with ApiError on an
   * HTTP error, a server-side error event, or a lost connection.
   * @param {{ text: string, locale: string, context?: object }} body
   * @param {{ onMeta?, onActivity?, onDelta?, onCard?, onDone? }} handlers
   * @param {AbortSignal} signal
   */
  async send(body, handlers, signal) {
    const path = `${BASE}/messages`;
    const inner = new AbortController();
    const forward = () => inner.abort(signal.reason);
    signal?.addEventListener('abort', forward, { once: true });
    let silent = false;
    let timer;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        silent = true;
        inner.abort();
      }, SILENCE_MS);
    };

    try {
      arm();
      let response;
      try {
        response = await fetch(buildApiUrl(API_PROXY_PATH, path), {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
          redirect: 'error',
          signal: inner.signal,
          headers: browserSessionHeaders(path, { 'Content-Type': 'application/json', Accept: 'text/event-stream' }),
          body: JSON.stringify(body),
        });
      } catch (error) {
        throw networkError(error, signal);
      }

      const type = response.headers.get('content-type') ?? '';
      if (!response.ok || !type.includes('text/event-stream')) {
        const text = await response.text();
        // Throws an ApiError for 4xx/5xx (with the backend code: RATE_LIMITED, ASSISTANT_BUSY, ...)
        decodeApiResponse({ status: response.status, text, contentType: type, retryAfterHeader: response.headers.get('retry-after') });
        throw new ApiError({ status: response.status, code: 'INVALID_RESPONSE', message: 'Unexpected assistant response.' });
      }

      let outcome = null;
      const parser = createSseParser((message) => {
        const payload = payloadOf(message) ?? {};
        if (message.event === 'meta') handlers.onMeta?.(payload);
        else if (message.event === 'activity') handlers.onActivity?.(payload.tool);
        else if (message.event === 'delta' && typeof payload.text === 'string') handlers.onDelta?.(payload.text);
        else if (message.event === 'card' && payload.card) handlers.onCard?.(payload.card);
        else if (message.event === 'done') outcome = { done: payload };
        else if (message.event === 'error') outcome = { error: payload };
      });

      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          arm();
          if (done) break;
          parser.push(value);
          if (outcome) break;
        }
      } catch (error) {
        if (silent) throw new ApiError({ status: 0, code: 'TIMEOUT', message: 'The answer stopped arriving.' });
        throw networkError(error, signal);
      } finally {
        reader.cancel().catch(() => {});
      }
      if (!outcome) parser.end();

      if (outcome?.error) throw new ApiError({ status: 200, code: outcome.error.code || 'ASSISTANT_FAILED', message: outcome.error.message });
      if (!outcome?.done) throw new ApiError({ status: 0, code: 'STREAM_INTERRUPTED', message: 'The connection was interrupted.' });
      handlers.onDone?.(outcome.done);
      return outcome.done;
    } catch (error) {
      observeSessionError(error);
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', forward);
    }
  },
};
