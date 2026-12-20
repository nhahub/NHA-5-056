'use strict';
// The one way to reach the private verification AI service.
//   * configuration is checked first (secret of 32+ characters, a local http or an https URL, no credentials in it)
//   * one request at a time from this process: the service checks one image at a time and answers 503 "busy"
//     while it works, so requests wait their turn here instead of failing
//   * a "busy" answer from another server is retried a few times within the time limit
// Errors are AiUnavailable with a short reason (config, unreachable, timeout, disabled, rejected, invalid) and
// never carry the service's own text.

const LOCAL_HOSTS = ['127.0.0.1', 'localhost', '[::1]'];

class AiUnavailable extends Error {
  constructor(reason) {
    super('Verification AI unavailable');
    this.name = 'AiUnavailable';
    this.reason = reason;
  }
}

function configuration() {
  const secret = process.env.VERIFICATION_AI_SECRET || '';
  let url;
  try {
    url = new URL(process.env.VERIFICATION_AI_URL || 'http://127.0.0.1:8002');
  } catch {
    return { problem: 'url' };
  }
  if (secret.length < 32) return { problem: 'secret' };
  const local = url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname);
  if (url.username || url.password || url.search || url.hash || !(url.protocol === 'https:' || local)) return { problem: 'url' };
  return { url, secret };
}

let tail = Promise.resolve();
const inTurn = (work) => {
  const run = tail.then(work, work);
  tail = run.catch(() => {});
  return run;
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function readJson(res, maxBytes) {
  const reader = res.body.getReader();
  const parts = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) throw new AiUnavailable('invalid');
      parts.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    throw new AiUnavailable('invalid');
  }
}

/**
 * POST a JSON body to the AI service and return its JSON answer.
 * @param {string} path e.g. '/v1/identity'
 * @param {object} body
 * @param {{ timeoutMs?: number, maxBytes?: number, retries?: number, fetchImpl?: typeof fetch }} [options]
 */
async function post(path, body, { timeoutMs = 90_000, maxBytes = 16_384, retries = 4, fetchImpl = fetch } = {}) {
  const config = configuration();
  if (config.problem) throw new AiUnavailable('config');
  const payload = JSON.stringify(body);
  return inTurn(async () => {
    const deadline = Date.now() + timeoutMs;
    for (let attempt = 0; ; attempt += 1) {
      const left = deadline - Date.now();
      if (left <= 0) throw new AiUnavailable('timeout');
      let res;
      try {
        res = await fetchImpl(new URL(path, config.url), {
          method: 'POST',
          headers: { authorization: `Bearer ${config.secret}`, 'content-type': 'application/json' },
          body: payload,
          redirect: 'error',
          signal: AbortSignal.timeout(left),
        });
      } catch (error) {
        throw new AiUnavailable(error?.name === 'TimeoutError' ? 'timeout' : 'unreachable');
      }
      const busy = res.status === 503 && res.headers?.get?.('x-verification-capacity') === 'busy';
      if (busy && attempt < retries) {
        await res.body?.cancel().catch(() => {});
        await sleep(Math.min(Math.max(0, deadline - Date.now()), 1500 * (attempt + 1)));
        continue;
      }
      if (!res.ok || !res.body) {
        await res.body?.cancel().catch(() => {});
        throw new AiUnavailable(res.status === 401 ? 'rejected' : res.status === 503 ? (busy ? 'busy' : 'disabled') : 'invalid');
      }
      return readJson(res, maxBytes);
    }
  });
}

/** GET /ready with the secret: { ready, models } — for the startup line and the doctor script. */
async function ready({ timeoutMs = 120_000, fetchImpl = fetch } = {}) {
  const config = configuration();
  if (config.problem) throw new AiUnavailable('config');
  let res;
  try {
    res = await fetchImpl(new URL('/ready', config.url), {
      headers: { authorization: `Bearer ${config.secret}` },
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new AiUnavailable(error?.name === 'TimeoutError' ? 'timeout' : 'unreachable');
  }
  if (!res.ok || !res.body) {
    await res.body?.cancel().catch(() => {});
    throw new AiUnavailable(res.status === 401 ? 'rejected' : 'invalid');
  }
  const answer = await readJson(res, 4096);
  return { ready: answer?.ready === true, models: answer?.models && typeof answer.models === 'object' ? answer.models : {} };
}

module.exports = { AiUnavailable, configuration, post, ready };
