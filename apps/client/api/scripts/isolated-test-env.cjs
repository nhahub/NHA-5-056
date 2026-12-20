'use strict';
// Test-only configuration. Do not load the application's development/production .env.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const appDir = path.resolve(__dirname, '..');

function buildIsolatedEnv(input, {cwd = process.cwd(), exists = fs.existsSync, makeTemp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tabibi-suite-'))} = {}) {
  if (input.TABIBI_LOCAL_SUITE_TEST !== '1') throw new Error('Opt in with TABIBI_LOCAL_SUITE_TEST=1 in a disposable local test environment.');
  if (String(input.NODE_ENV).toLowerCase() === 'production') throw new Error('Refusing production mode.');
  for (const dir of new Set([cwd, appDir])) {
    for (const name of ['.env', '.env.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local']) {
      if (exists(path.join(dir, name))) throw new Error('Use a clean test copy without application .env files.');
    }
  }
  const port = input.TABIBI_TEST_MONGO_PORT || '27017';
  const replica = input.TABIBI_TEST_REPLICA_SET || 'rs0';
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw new Error('Invalid local MongoDB port.');
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(replica)) throw new Error('Invalid local replica set name.');
  const dbName = 'tabibi_suite_test_' + crypto.randomUUID().replaceAll('-', '');
  const secret = () => crypto.randomBytes(32).toString('hex');
  // Retain only essential OS settings; never inherit service endpoints or credentials.
  const env = Object.fromEntries(Object.entries(input).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|TEMP|TMP|TMPDIR|LANG|LC_ALL|HOME|USERPROFILE)$/i.test(key)));
  return {...env, NODE_ENV: 'test', TABIBI_LOCAL_SUITE_TEST: '1',
    MONGO_URI: `mongodb://127.0.0.1:${port}/?replicaSet=${replica}&directConnection=true`,
    MONGO_DB_NAME: dbName, STORAGE_PATH: makeTemp(), STORAGE_PROVIDER: 'local',
    JWT_ACCESS_SECRET: secret(), JWT_REFRESH_SECRET: secret(), JWT_PENDING_SECRET: secret(),
    OTP_SECRET: secret(), INTERNAL_SERVICE_SECRET: secret(),
    COMMUNITY_ENABLED: 'false', VERIFICATION_AI_ENABLED: 'false', EVIDENCE_SCAN_REQUIRED: 'false',
    REQUEST_TIMERS: 'false', CLIENT_PUBLIC_URL: 'http://127.0.0.1', PAYMENT_SIMULATION_ENABLED: 'false'};
}
function configureIsolatedEnv() {
  const env = buildIsolatedEnv(process.env);
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, env);
  return env;
}
module.exports = {buildIsolatedEnv, configureIsolatedEnv};
