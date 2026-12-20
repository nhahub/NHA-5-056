import { observeSessionError, browserSessionHeaders } from '../auth/session-events.mjs';
import { ApiError, decodeApiResponse, networkError, apiRequest } from './client.js';
import { API_PROXY_PATH, buildApiUrl } from './config.mjs';

/** Preserve field order; arrays emit repeated fields for endpoints that support them. */
export function makeMultipart(fields) {
  if (fields instanceof FormData) return fields;
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item != null) form.append(name, item);
    }
  }
  return form;
}

/** Client validation is convenience only; the API still validates file signatures, size and authorization. */
export function validateDocumentFile(file, { maxBytes = 5 * 1024 * 1024, allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] } = {}) {
  if (!file || typeof file.size !== 'number') throw new ApiError({ status: 400, code: 'FILE_REQUIRED', message: 'No file provided.' });
  if (file.size > maxBytes) throw new ApiError({ status: 400, code: 'FILE_TOO_LARGE', message: 'File exceeds maximum allowed size.' });
  if (!allowedTypes.includes(file.type)) throw new ApiError({ status: 400, code: 'INVALID_FILE_TYPE', message: 'File type is not allowed.' });
}

/** Use fetch when progress is not needed; XHR is the progress-capable transport, with the same URL and decoder. */
export async function uploadMultipart(path, fields, { onProgress, signal, method = 'POST', headers } = {}) {
  if (signal?.aborted) throw networkError(null, signal);
  const form = makeMultipart(fields);
  if (!onProgress) return apiRequest(path, { method, body: form, signal, headers });
  const url = buildApiUrl(API_PROXY_PATH, path);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    let settled = false;
    function finish(fn, value) {
      if (settled) return;
      settled = true;
      signal?.removeEventListener('abort', abort);
      xhr.onload = xhr.onerror = xhr.onabort = xhr.ontimeout = null;
      xhr.upload.onprogress = null;
      fn(value);
    }
    try {
      xhr.open(method, url);
      xhr.withCredentials = true;
      const requestHeaders = browserSessionHeaders(path, headers);
      if (!requestHeaders.has('accept')) requestHeaders.set('Accept', 'application/json');
      requestHeaders.delete('Content-Type');
      requestHeaders.forEach((value, key) => xhr.setRequestHeader(key, value));
      xhr.upload.onprogress = event => {
        if (event.lengthComputable && event.total > 0) onProgress(Math.round(event.loaded * 100 / event.total));
      };
      xhr.onload = () => {
        try {
          finish(resolve, decodeApiResponse({ status: xhr.status, text: xhr.responseText, contentType: xhr.getResponseHeader('content-type') || '', retryAfterHeader: xhr.getResponseHeader('retry-after') }));
        } catch (error) { observeSessionError(error); finish(reject, error); }
      };
      xhr.onerror = () => finish(reject, networkError(null, signal));
      xhr.ontimeout = () => finish(reject, new DOMException('Upload timed out', 'TimeoutError'));
      xhr.onabort = () => finish(reject, networkError(new DOMException('Aborted', 'AbortError'), signal));
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) { finish(reject, networkError(null, signal)); return; }
      xhr.send(form);
    } catch (error) { finish(reject, error); }
  });
}
