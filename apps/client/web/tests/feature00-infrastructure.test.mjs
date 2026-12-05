import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { API_PROXY_PATH, resolveApiConfig, resolveSiteUrl, buildApiUrl, sessionCookieName } from '../src/lib/api/config.mjs';
import { apiRequest, requestApi, decodeApiResponse, ApiError } from '../src/lib/api/client.js';
import { makeMultipart, uploadMultipart, validateDocumentFile } from '../src/lib/api/upload.js';
import { serverRequestOptions, serializeSessionCookie } from '../src/lib/api/server-options.mjs';
import { checkSession } from '../src/lib/api/session.mjs';
import { queryDefaults, retryQuery, resetSessionCache, currentQueryScope } from '../src/lib/query/policy.mjs';

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const mockFetch = (t, fn) => t.mock.method(globalThis, 'fetch', fn);

test('dev fallback, production requirement and precedence match the rewrite contract', () => {
  assert.equal(API_PROXY_PATH, '/api/v1');
  assert.equal(resolveApiConfig({ NODE_ENV: 'development' }).baseUrl, 'http://localhost:5000/api');
  assert.throws(() => resolveApiConfig({ NODE_ENV: 'production' }), /CLIENT_API_URL is required/);
  assert.deepEqual(resolveApiConfig({ NODE_ENV: 'production', CLIENT_API_URL: 'https://client.example/api///', NEXT_PUBLIC_CLIENT_API_URL: 'https://ignored.example/api' }), { baseUrl: 'https://client.example/api', origin: 'https://client.example' });
  assert.equal(resolveApiConfig({ NEXT_PUBLIC_CLIENT_API_URL: 'https://fallback.example/api' }).baseUrl, 'https://fallback.example/api');
});
test('configuration rejects relative URLs, admin-like paths, credentials, query and fragments', () => {
  for (const value of ['/api', 'ftp://host/api', 'https://host/admin/api', 'https://u:p@host/api', 'https://host/api?x=1', 'https://host/api#x']) {
    assert.throws(() => resolveApiConfig({ CLIENT_API_URL: value }), /Invalid Client API URL/);
  }
  assert.equal(sessionCookieName({}), 'jwt');
  assert.equal(sessionCookieName({ SESSION_COOKIE_NAME: 'client_session' }), 'client_session');
  assert.throws(() => sessionCookieName({ SESSION_COOKIE_NAME: 'bad;name' }));
});
test('canonical site origin recognizes legacy config and validates production', () => {
  assert.equal(resolveSiteUrl(undefined, 'https://web.example/', 'production'), 'https://web.example');
  assert.equal(resolveSiteUrl('https://primary.example', 'https://legacy.example', 'production'), 'https://primary.example');
  assert.equal(resolveSiteUrl(undefined, undefined, 'development'), 'http://localhost:3000');
  assert.throws(() => resolveSiteUrl(undefined, undefined, 'production'), /NEXT_PUBLIC_SITE_URL/);
  assert.throws(() => resolveSiteUrl('https://web.example/path', undefined, 'production'), /Invalid site URL/);
});
test('query serialization preserves existing query, arrays, false and zero', () => {
  const url = buildApiUrl('/api/v1', '/catalog/services?keep=1&page=9', { page: 2, q: 'رعاية منزلية', types: ['a', 'b'], flag: false, zero: 0, ignore: null });
  const params = new URL(url, 'http://test').searchParams;
  assert.equal(params.get('keep'), '1'); assert.equal(params.get('page'), '2'); assert.equal(params.get('q'), 'رعاية منزلية');
  assert.deepEqual(params.getAll('types'), ['a', 'b']); assert.equal(params.get('flag'), 'false'); assert.equal(params.get('zero'), '0'); assert.equal(params.has('ignore'), false);
  assert.equal(buildApiUrl('/api/v1', '/a?x=1', new URLSearchParams('x=2&x=3')), '/api/v1/a?x=2&x=3');
});
test('rejects external destinations and dot traversal', () => {
  for (const path of ['https://host/api', '//host/api', '/a/../b', '/%2e%2e/b', '/a\\b', '/a#b']) assert.throws(() => buildApiUrl('/api/v1', path));
});
test('browser request uses same origin, cookie credentials, custom headers, method and JSON', async t => {
  const fetch = mockFetch(t, async () => json({ data: { id: 3 } }, 201));
  const signal = new AbortController().signal;
  assert.deepEqual(await apiRequest('/requests', { method: 'POST', body: { n: 1 }, signal, headers: { 'X-Test': 'yes' }, query: { page: 1 } }), { data: { id: 3 } });
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, '/api/v1/requests?page=1'); assert.equal(options.method, 'POST'); assert.equal(options.credentials, 'include'); assert.equal(options.cache, 'no-store');
  assert.equal(options.headers.get('content-type'), 'application/json'); assert.equal(options.headers.get('x-test'), 'yes'); assert.equal(options.body, '{"n":1}'); assert.equal(options.signal, signal); assert.equal(options.redirect, 'error');
});
test('HTTP methods and empty response do not invent a body', async t => {
  const fetch = mockFetch(t, async () => new Response(null, { status: 204 }));
  for (const method of ['GET', 'PATCH', 'PUT', 'DELETE']) assert.equal(await apiRequest('/x', { method }), null);
  assert.deepEqual(fetch.mock.calls.map(c => c.arguments[1].method), ['GET','PATCH','PUT','DELETE']);
  for (const call of fetch.mock.calls) { assert.equal(call.arguments[1].body, undefined); assert.equal(call.arguments[1].headers.has('content-type'), false); }
});
test('FormData is passed intact and multipart header is left to browser', async t => {
  const form = new FormData(); form.append('file', new Blob(['bytes'], { type: 'application/pdf' }), 'document.pdf');
  const fetch = mockFetch(t, async () => json({ uploaded: true }));
  await apiRequest('/documents/upload', { method: 'POST', body: form, headers: { 'Content-Type': 'multipart/form-data' } });
  assert.equal(fetch.mock.calls[0].arguments[1].body, form);
  assert.equal(fetch.mock.calls[0].arguments[1].headers.has('content-type'), false);
});
test('raw JSON, arrays, text, empty and malformed JSON', () => {
  assert.deepEqual(decodeApiResponse({ status: 200, text: '[1,2]', contentType: 'application/json' }), [1,2]);
  assert.equal(decodeApiResponse({ status: 200, text: '"value"', contentType: 'application/json; charset=utf-8' }), 'value');
  assert.equal(decodeApiResponse({ status: 200, text: '{plain}', contentType: 'text/plain' }), '{plain}');
  assert.equal(decodeApiResponse({ status: 204, text: '' }), null);
  assert.throws(() => decodeApiResponse({ status: 200, text: '{bad', contentType: 'application/json' }), { code: 'INVALID_RESPONSE', status: 200 });
  assert.throws(() => decodeApiResponse({ status: 200, text: '<html>', contentType: 'text/html' }), { code: 'INVALID_RESPONSE' });
});
test('preserves status, validation details, conflict and nested error code; server text is safe', async t => {
  mockFetch(t, async (_url, options) => json({ code: 'VALIDATION_ERROR', message: 'Bad field', errors: [{ field: 'email' }] }, Number(options.headers.get('x-status'))));
  for (const status of [400,401,403,404,409,410,422,429,500,503]) {
    await assert.rejects(apiRequest('/x', { headers: { 'X-Status': String(status) } }), error => error instanceof ApiError && error.status === status && error.code === 'VALIDATION_ERROR' && error.details.errors[0].field === 'email' && (status < 500 ? error.message === 'Bad field' : error.message !== 'Bad field'));
  }
  assert.throws(() => decodeApiResponse({ status: 409, text: '{"error":{"code":"CONFLICT","message":"Exists"}}', contentType: 'application/problem+json' }), { code: 'CONFLICT', message: 'Exists', status: 409 });
  assert.throws(() => decodeApiResponse({ status: 502, text: 'internal upstream', contentType: 'text/plain' }), { details: 'internal upstream', message: 'Request failed with status 502' });
});
test('Retry-After supports body, seconds, HTTP dates and missing values', () => {
  for (const [text, header, expected] of [['{"retryAfter":0}','30',0],['{}','15',15],['{}',null,null],['{}',new Date(0).toUTCString(),0]]) {
    assert.throws(() => decodeApiResponse({ status: 429, text, contentType: 'application/json', retryAfterHeader: header }), { retryAfter: expected });
  }
});
test('network, body-read and abort errors remain distinguishable', async t => {
  const fetch = mockFetch(t, async () => { throw new TypeError('network details not exposed'); });
  await assert.rejects(apiRequest('/x'), { status: 0, code: 'NETWORK_ERROR', message: 'Network error' });
  fetch.mock.mockImplementation(async () => ({ text: async () => { throw new Error('stream closed'); } }));
  await assert.rejects(apiRequest('/x'), { code: 'NETWORK_ERROR' });
  const controller = new AbortController(); controller.abort();
  await assert.rejects(apiRequest('/x', { signal: controller.signal }), { name: 'AbortError' });
  const running = new AbortController();
  fetch.mock.mockImplementation(async (_url, opts) => new Promise((_resolve, reject) => opts.signal.addEventListener('abort', () => reject(opts.signal.reason), { once: true })));
  const pending = apiRequest('/x', { signal: running.signal }); running.abort(); await assert.rejects(pending, { name: 'AbortError' });
});
test('server uses absolute base, explicit cookie, no cache; public requests may revalidate', async t => {
  const fetch = mockFetch(t, async () => json({ success: true }));
  assert.equal(serializeSessionCookie('jwt', 'test;value'), 'jwt=test%3Bvalue');
  assert.equal(serializeSessionCookie('jwt', null), null);
  const auth = serverRequestOptions({ cookieHeader: 'jwt=fake', next: { revalidate: 60 } });
  await requestApi('https://client.example/api', '/auth/me', auth);
  let [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, 'https://client.example/api/auth/me'); assert.equal(options.headers.get('cookie'), 'jwt=fake'); assert.equal(options.credentials, 'omit'); assert.equal(options.cache, 'no-store'); assert.equal(options.next, undefined);
  await requestApi('https://client.example/api', '/catalog/categories', serverRequestOptions({ next: { revalidate: 60 } }));
  options = fetch.mock.calls[1].arguments[1]; assert.equal(options.headers.has('cookie'), false); assert.equal(options.cache, undefined); assert.equal(options.next.revalidate, 60);
  assert.equal(serverRequestOptions({ headers: { Authorization: 'Bearer fake' }, next: { revalidate: 60 } }).next, undefined);
});
test('session only checks when cookie exists, and distinguishes auth denial and unavailable API', async () => {
  let calls = 0;
  const readUser = async () => { calls++; return { id: 'fake-user' }; };
  assert.equal((await checkSession({ cookieHeader: null, readUser })).state, 'guest'); assert.equal(calls, 0);
  assert.equal((await checkSession({ cookieHeader: 'jwt=fake', readUser })).state, 'ok'); assert.equal(calls, 1);
  for (const status of [401,403,429,500]) {
    let n = 0;
    const result = await checkSession({ cookieHeader: 'jwt=fake', readUser: async () => { n++; throw new ApiError({ status }); }, wait: async () => {} });
    assert.equal(result.state, status <= 403 ? 'guest' : 'unavailable'); assert.equal(n, 1);
  }
  assert.equal((await checkSession({ cookieHeader: 'jwt=fake', readUser: async () => null })).state, 'unavailable');
});
test('session transient failure retries once without refresh or mutation', async () => {
  let n = 0, waits = 0;
  const result = await checkSession({ cookieHeader: 'jwt=fake', readUser: async ({ signal }) => { assert.ok(signal instanceof AbortSignal); if (++n === 1) throw new ApiError({ status: 503 }); return { id: 'u' }; }, wait: async () => { waits++; } });
  assert.equal(result.state, 'ok'); assert.equal(n, 2); assert.equal(waits, 1);
  n = 0;
  assert.equal((await checkSession({ cookieHeader: 'jwt=fake', readUser: async () => { n++; throw new ApiError({ status: 0, code: 'NETWORK_ERROR' }); }, wait: async () => {} })).state, 'unavailable'); assert.equal(n, 2);
});
test('multipart fields preserve order and repeated entries, validation matches document limit', () => {
  const file = new File(['bytes'], 'file.pdf', { type: 'application/pdf' });
  const form = makeMultipart({ documentType: 'identity', files: [file, file], skip: null });
  assert.deepEqual([...form.keys()], ['documentType','files','files']); assert.equal(form.getAll('files').length, 2);
  assert.doesNotThrow(() => validateDocumentFile(file)); assert.throws(() => validateDocumentFile(null), { code: 'FILE_REQUIRED' });
  assert.throws(() => validateDocumentFile({ size: 5 * 1024 * 1024 + 1, type: 'application/pdf' }), { code: 'FILE_TOO_LARGE' });
  assert.throws(() => validateDocumentFile({ size: 10, type: 'application/exe' }), { code: 'INVALID_FILE_TYPE' });
});
test('multipart fetch path uses same client and credential contract', async t => {
  const fetch = mockFetch(t, async () => json({ success: true }, 201));
  const result = await uploadMultipart('/documents/proxy-upload', { documentType: 'identity', file: new File(['data'], 'fake.pdf', { type: 'application/pdf' }) });
  assert.equal(result.success, true); assert.equal(fetch.mock.calls[0].arguments[0], '/api/v1/documents/proxy-upload');
  assert.equal(fetch.mock.calls[0].arguments[1].credentials, 'include'); assert.equal(fetch.mock.calls[0].arguments[1].body.get('documentType'), 'identity');
});
test('progress XHR branch handles success, status errors, cancellation and listener cleanup', async t => {
  let xhr;
  class MockXHR {
    constructor() { xhr = this; this.upload = {}; this.headers = {}; }
    open(method, url) { this.method = method; this.url = url; }
    setRequestHeader(key,value) { this.headers[key] = value; }
    getResponseHeader(name) { return name === 'content-type' ? 'application/json' : null; }
    send(form) { this.body = form; this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 2 }); }
    abort() { this.aborted = true; this.onabort?.(); }
    reply(status, body) { this.status = status; this.responseText = JSON.stringify(body); this.onload?.(); }
  }
  const prior = globalThis.XMLHttpRequest; globalThis.XMLHttpRequest = MockXHR; t.after(() => { if (prior) globalThis.XMLHttpRequest = prior; else delete globalThis.XMLHttpRequest; });
  const signal = new AbortController(); let progress;
  let pending = uploadMultipart('/documents/upload', { type: 'a' }, { onProgress: p => { progress = p; }, signal: signal.signal });
  assert.equal(xhr.url, '/api/v1/documents/upload'); assert.equal(xhr.withCredentials, true); assert.equal(progress, 50); assert.equal(xhr.headers['content-type'], undefined);
  xhr.reply(201, { data: { id: 'fake' } }); assert.deepEqual(await pending, { data: { id: 'fake' } }); assert.equal(xhr.onload, null);
  signal.abort(); assert.equal(xhr.aborted, undefined);
  pending = uploadMultipart('/documents/upload', {}, { onProgress() {} }); xhr.reply(403, { code: 'FORBIDDEN' }); await assert.rejects(pending, { status: 403, code: 'FORBIDDEN' });
  const cancel = new AbortController(); pending = uploadMultipart('/documents/upload', {}, { onProgress() {}, signal: cancel.signal }); cancel.abort(); await assert.rejects(pending, { name: 'AbortError' });
  await assert.rejects(uploadMultipart('/documents/upload', {}, { onProgress() {}, signal: cancel.signal }), { name: 'AbortError' });
});
test('query defaults and retry behavior do not repeat failed mutations', () => {
  assert.equal(queryDefaults.mutations.retry, 0); assert.equal(queryDefaults.queries.staleTime, 30000); assert.equal(queryDefaults.queries.refetchOnWindowFocus, false);
  assert.equal(retryQuery(0, { status: 503 }), true); assert.equal(retryQuery(1, { status: 503 }), false);
  assert.equal(retryQuery(0, { code: 'NETWORK_ERROR' }), true);
  for (const status of [400,401,403,404,409,410,429,500]) assert.equal(retryQuery(0, { status }), false);
  assert.equal(retryQuery(0, { name: 'AbortError', code: 'NETWORK_ERROR' }), false);
});
test('cache reset contract cancels before clearing and switches owner (test double)', async () => {
  const calls = []; const cache = new Map([['private','old']]);
  const client = { async cancelQueries() { calls.push('cancel'); }, clear() { calls.push('clear'); cache.clear(); } };
  await resetSessionCache(client, 'patient:a'); assert.deepEqual(calls, ['cancel','clear']); assert.equal(currentQueryScope(client), 'patient:a'); assert.equal(cache.size, 0);
  cache.set('private','patient a'); await resetSessionCache(client, 'provider:b'); assert.equal(currentQueryScope(client), 'provider:b'); assert.equal(cache.size,0);
  await resetSessionCache(client); assert.equal(currentQueryScope(client), undefined);
});
test('native HTTP roundtrip against isolated test server (not Tabibi API)', async t => {
  const server = createServer(async (req,res) => {
    let body = ''; for await (const chunk of req) body += chunk;
    res.writeHead(201, { 'content-type': 'application/json' }); res.end(JSON.stringify({ path: req.url, method: req.method, cookie: req.headers.cookie, body: JSON.parse(body) }));
  });
  server.listen(0,'127.0.0.1'); await once(server,'listening'); t.after(() => server.close());
  const { port } = server.address();
  const result = await requestApi(`http://127.0.0.1:${port}/api`, '/test', { method: 'POST', body: { a: 1 }, query: { page: 2 }, ...serverRequestOptions({ cookieHeader: 'jwt=fake' }) });
  assert.deepEqual(result, { path: '/api/test?page=2', method: 'POST', cookie: 'jwt=fake', body: { a: 1 } });
});
