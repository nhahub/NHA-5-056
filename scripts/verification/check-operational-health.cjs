'use strict';
// Read-only status aggregator. No .env files are loaded; targets are trusted operator inputs.
const defaults = {
  clientApi: ['CLIENT_HEALTH_URL', 'http://127.0.0.1:5000/health/ready', 'ready'],
  adminApi: ['ADMIN_HEALTH_URL', 'http://127.0.0.1:5001/health/ready', 'ready'],
  clientWeb: ['CLIENT_WEB_HEALTH_URL', 'http://127.0.0.1:3000/', 'http'],
  adminWeb: ['ADMIN_WEB_HEALTH_URL', 'http://127.0.0.1:5173/', 'http'],
  communityWorker: ['COMMUNITY_WORKER_HEALTH_URL', 'http://127.0.0.1:5102/health/ready', 'ready'],
  verificationWorker: ['VERIFICATION_WORKER_HEALTH_URL', 'http://127.0.0.1:5103/health/ready', 'ready'],
  aiProcess: ['AI_HEALTH_URL', 'http://127.0.0.1:8002/health', 'alive'],
};
function targetUrl(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw Error('Invalid health URL');
  return url;
}
async function checkTarget(value, expected, { fetcher = fetch, timeoutMs = 5000 } = {}) {
  try {
    const res = await fetcher(targetUrl(value), { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' });
    if (!res.ok) { await res.body?.cancel(); return 'unavailable'; }
    if (expected === 'http') { await res.body?.cancel(); return 'http_reachable'; }
    // Limit even successful JSON bodies; never print a remote response or URL.
    const reader = res.body.getReader();
    let size = 0, parts = [];
    try {
      for (;;) {
        const { value: chunk, done } = await reader.read();
        if (done) break;
        size += chunk.byteLength;
        if (size > 8192) { await reader.cancel(); return 'unavailable'; }
        parts.push(Buffer.from(chunk));
      }
    } finally { reader.releaseLock(); }
    const body = JSON.parse(Buffer.concat(parts).toString('utf8'));
    if (body.status !== expected) return 'unavailable';
    if (expected === 'ready' && (!body.checks || typeof body.checks !== 'object' || Array.isArray(body.checks) || !Object.keys(body.checks).length || !Object.values(body.checks).every(v => v === 'ok'))) return 'unavailable';
    return expected === 'alive' ? 'process_alive' : 'ready';
  } catch { return 'unavailable'; }
}
async function run(args, env = process.env, options = {}) {
  const supported = ['--community', '--verification-ai', '--web', '--help'];
  if (args.some(arg => !supported.includes(arg))) throw Error('Unknown health option');
  const selected = ['clientApi','adminApi'];
  if (args.includes('--web')) selected.push('clientWeb','adminWeb');
  if (args.includes('--community')) selected.push('communityWorker');
  if (args.includes('--verification-ai')) selected.push('verificationWorker','aiProcess');
  const results = await Promise.all(Object.entries(defaults).map(async ([name,[key,fallback,expected]]) => [name, selected.includes(name) ? await checkTarget(env[key] || fallback, expected, options) : 'not_checked']));
  return Object.fromEntries(results);
}
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) console.log('node scripts/verification/check-operational-health.cjs [--web] [--community] [--verification-ai]');
  else run(args).then(result => {
    console.log(JSON.stringify(result,null,2));
    console.log('Only selected service health was checked; not a production, storage, model, or E2E acceptance test.');
    process.exitCode = Object.values(result).includes('unavailable') ? 1 : 0;
  }).catch(() => { console.error('Invalid health checker arguments'); process.exitCode = 2; });
}
module.exports = { targetUrl, checkTarget, run };
