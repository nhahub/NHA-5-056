'use strict';
const { performance } = require('node:perf_hooks');

// Read-only, bounded and coalesced checks. A timed-out dependency is not called
// again until its original operation settles, even if probes arrive continuously.
function boundedCheck(check, timeoutMs) {
  let pending;
  return async () => {
    if (!pending) {
      pending = Promise.resolve().then(check).then(value => value === true, () => false)
        .finally(() => { pending = undefined; });
    }
    let timer;
    try {
      return await Promise.race([pending, new Promise(resolve => { timer = setTimeout(() => resolve(false), timeoutMs); })]);
    } finally { clearTimeout(timer); }
  };
}
function createReadiness(checks, { timeoutMs = 2000, cacheMs = 2000, now = () => performance.now() } = {}) {
  const entries = Object.entries(checks).map(([name, check]) => [name, boundedCheck(check, timeoutMs)]);
  let pending, cached, cachedAt = -Infinity;
  return async () => {
    if (cached && now() - cachedAt < cacheMs) return cached;
    if (!pending) {
      pending = Promise.all(entries.map(async ([name, check]) => [name, await check() ? 'ok' : 'unavailable']))
        .then(results => {
          cached = { status: results.every(([, state]) => state === 'ok') ? 'ready' : 'not_ready', checks: Object.fromEntries(results) };
          cachedAt = now();
          return cached;
        }).finally(() => { pending = undefined; });
    }
    return pending;
  };
}
async function mongoReady(connection) {
  if (connection.readyState !== 1 || !connection.db) return false;
  const reply = await connection.db.command({ ping: 1 }, { maxTimeMS: 1500 });
  return reply.ok === 1 && connection.readyState === 1;
}
function mountApiHealth(app, connection) {
  const ready = createReadiness({ database: () => mongoReady(connection) });
  app.get('/health/live', (_req, res) => res.set('Cache-Control', 'no-store').status(200).json({ status: 'alive' }));
  app.get('/health/ready', async (_req, res) => {
    const result = await ready();
    res.set('Cache-Control', 'no-store').status(result.status === 'ready' ? 200 : 503).json(result);
  });
}
module.exports = { createReadiness, mongoReady, mountApiHealth };
