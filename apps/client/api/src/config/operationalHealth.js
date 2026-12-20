'use strict';
const http = require('node:http');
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
async function redisReady(redis) {
  if (!redis || redis.status !== 'ready') return false;
  return await redis.ping() === 'PONG' && redis.status === 'ready';
}
async function workerReady(worker) {
  if (!worker.isRunning() || worker.isPaused() || worker.closing) return false;
  return redisReady(await worker.client);
}
function mountApiHealth(app, connection) {
  const ready = createReadiness({ database: () => mongoReady(connection) });
  app.get('/health/live', (_req, res) => res.set('Cache-Control', 'no-store').status(200).json({ status: 'alive' }));
  app.get('/health/ready', async (_req, res) => {
    const result = await ready();
    res.set('Cache-Control', 'no-store').status(result.status === 'ready' ? 200 : 503).json(result);
  });
}
// Cycle health is separate from process/queue liveness. First successful cycle
// is required, and stale or failed cycles become unready without restarting jobs.
function cycleMonitor({ staleMs, now = () => performance.now() }) {
  let lastSuccess, failed = false, stopping = false;
  return {
    success() { lastSuccess = now(); failed = false; },
    failure() { failed = true; },
    stop() { stopping = true; },
    ready() { return !stopping && !failed && lastSuccess !== undefined && now() - lastSuccess <= staleMs; },
  };
}
function workerHealthConfig(portValue, hostValue = '127.0.0.1') {
  if (portValue === undefined || portValue === '') return null; // opt-in, no new listening port by default
  if (!/^\d{1,5}$/.test(portValue) || Number(portValue) < 1 || Number(portValue) > 65535) throw Error('Invalid worker health port');
  if (!['127.0.0.1', '::1', '0.0.0.0'].includes(hostValue)) throw Error('Invalid worker health host');
  return { port: Number(portValue), host: hostValue };
}
function workerHealthServer(checks, options) {
  const ready = createReadiness(checks, options);
  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (code, data) => { res.statusCode = code; res.end(JSON.stringify(data)); };
    if (req.method !== 'GET') return send(405, { status: 'method_not_allowed' });
    if (req.url === '/health/live') return send(200, { status: 'alive' });
    if (req.url !== '/health/ready') return send(404, { status: 'not_found' });
    const result = await ready();
    send(result.status === 'ready' ? 200 : 503, result);
  });
  server.requestTimeout = 5000;
  server.headersTimeout = 5000;
  server.keepAliveTimeout = 1000;
  return server;
}
async function startWorkerHealth(config, checks) {
  if (!config) return null;
  const server = workerHealthServer(checks);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config, () => { server.removeListener('error', reject); resolve(); });
  });
  return server;
}
function closeWorkerHealth(server) {
  if (server) { server.close(); server.closeAllConnections(); }
}
module.exports = { createReadiness, mongoReady, redisReady, workerReady, mountApiHealth, cycleMonitor, workerHealthConfig, workerHealthServer, startWorkerHealth, closeWorkerHealth };
