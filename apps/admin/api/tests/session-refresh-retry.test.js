'use strict';
// Refresh rotation (ADR-028): a lost answer may retry the replaced token once its replacement was never used;
// any other reuse still ends the session. Also: activity reported with a refresh, stable error codes, origin check.
// The Session and Staff models are replaced by a small in-memory store, so no database is needed.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-session-refresh-retry-only-0123456789';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const Session = require('../src/models/sessionModel');
const Staff = require('../src/models/staffModel');
const auditService = require('../src/services/auditService');
const tokens = require('../src/security/tokens');
const sessionService = require('../src/services/sessionService');
const { REFRESH_RETRY_SECONDS } = require('../src/constants');

const MINUTE = 60 * 1000;
const tick = () => new Promise((resolve) => setImmediate(resolve));

// ---------- in-memory doubles ----------

const sessions = new Map();
const audits = [];
const staffId = new mongoose.Types.ObjectId();
const staff = {
  _id: staffId,
  id: String(staffId),
  role: 'owner',
  mfaEnabled: true,
  changedPasswordAfter: () => false,
};

const clone = (doc) => (doc ? { ...doc, staff: doc.staff } : null);
const valueMatches = (actual, expected) => {
  if (expected === null) return actual === null || actual === undefined;
  if (expected && typeof expected === 'object' && '$gt' in expected) return actual instanceof Date && actual > expected.$gt;
  if (expected instanceof mongoose.Types.ObjectId) return String(actual) === String(expected);
  return String(actual) === String(expected);
};
const matches = (doc, filter) =>
  Object.entries(filter).every(([key, expected]) =>
    key === '$or' ? expected.some((part) => matches(doc, part)) : valueMatches(doc[key], expected)
  );
const apply = (doc, update) => {
  for (const [key, value] of Object.entries(update)) {
    if (key === '$inc') for (const [field, by] of Object.entries(value)) doc[field] += by;
    else if (key === '$unset') for (const field of Object.keys(value)) delete doc[field];
    else doc[key] = value;
  }
};
const find = (filter) => [...sessions.values()].find((doc) => matches(doc, filter));
const query = (getDoc) => {
  const q = {
    select: () => q,
    then: (resolve, reject) => tick().then(() => clone(getDoc())).then(resolve, reject),
  };
  return q;
};

Session.findOne = (filter) => query(() => find(filter));
Session.findById = (id) => query(() => sessions.get(String(id)));
Session.findOneAndUpdate = async (filter, update) => {
  await tick();
  const doc = find(filter);
  if (!doc) return null;
  apply(doc, update);
  return clone(doc);
};
Session.updateOne = async (filter, update) => {
  await tick();
  const doc = find(filter);
  if (doc) apply(doc, update);
  return { matchedCount: doc ? 1 : 0 };
};
Staff.findById = async () => {
  await tick();
  return staff;
};
auditService.record = async (ctx, action) => {
  audits.push(action);
};

const ctx = { ip: '127.0.0.1', userAgent: 'test' };

// A logged-in session, as createSession leaves it. Returns the refresh token the browser holds.
function login({ lastUsedAt = new Date(), createdAt = new Date() } = {}) {
  sessions.clear();
  audits.length = 0;
  const refreshToken = tokens.createRefreshToken();
  const _id = new mongoose.Types.ObjectId();
  sessions.set(String(_id), {
    _id,
    id: String(_id),
    staff: staffId,
    tokenHash: tokens.hashToken(refreshToken),
    generation: 1,
    lastUsedAt,
    createdAt,
    expiresAt: new Date(Date.now() + 12 * 60 * MINUTE),
  });
  return refreshToken;
}
const stored = () => [...sessions.values()][0];
const rejects = (promise, code) =>
  assert.rejects(promise, (err) => {
    assert.equal(err.statusCode, 401);
    assert.equal(err.code, code);
    return true;
  });
// The new access token reaches the API (any normal request after the refresh)
const useAccessToken = (result) => sessionService.authenticate(tokens.signAccessToken(staff, result.session));

// ---------- rotation and the retry window ----------

test('a normal refresh rotates the token and opens a short retry window for the replaced one', async () => {
  const first = login();
  const result = await sessionService.rotate(ctx, first);

  assert.notEqual(result.refreshToken, first);
  assert.equal(result.session.generation, 2);
  assert.equal(stored().previousTokenHash, tokens.hashToken(first));
  const windowMs = stored().retryUntil.getTime() - Date.now();
  assert.ok(windowMs > (REFRESH_RETRY_SECONDS - 5) * 1000 && windowMs <= REFRESH_RETRY_SECONDS * 1000, String(windowMs));
});

test('a lost answer: the replaced token comes back before the new one was used and gets a fresh pair', async () => {
  const first = login();
  const lost = await sessionService.rotate(ctx, first); // the page reloaded, this answer never arrived
  const windowEnd = stored().retryUntil.getTime();

  const retried = await sessionService.rotate(ctx, first);

  assert.notEqual(retried.refreshToken, lost.refreshToken);
  assert.equal(retried.session.generation, 3);
  assert.equal(stored().revokedAt, undefined);
  assert.equal(stored().retryUntil.getTime(), windowEnd, 'a retry never stretches the window');
  assert.deepEqual(audits, []);

  // The token from the lost answer is unknown now (it is neither the current nor the replaced one)
  await rejects(sessionService.rotate(ctx, lost.refreshToken), 'SESSION_ENDED');
  assert.equal(stored().revokedAt, undefined);
});

test('the fresh pair from a retry works and closes the window on first use', async () => {
  const first = login();
  await sessionService.rotate(ctx, first);
  const retried = await sessionService.rotate(ctx, first);

  await useAccessToken(retried);
  assert.equal(stored().retryUntil, undefined);
  const next = await sessionService.rotate(ctx, retried.refreshToken);
  assert.equal(next.session.generation, 4);
});

test('once the new tokens were used, the replaced token is a stolen copy: the session ends', async () => {
  const first = login();
  const result = await sessionService.rotate(ctx, first);
  await useAccessToken(result);
  assert.equal(stored().retryUntil, undefined);

  await rejects(sessionService.rotate(ctx, first), 'SESSION_REUSED');
  assert.ok(stored().revokedAt instanceof Date);
  assert.deepEqual(audits, ['refresh.reuse_detected']);
  await rejects(sessionService.rotate(ctx, result.refreshToken), 'SESSION_ENDED');
});

test('the replaced token after the retry window is reuse', async () => {
  const first = login();
  await sessionService.rotate(ctx, first);
  stored().retryUntil = new Date(Date.now() - 1000);

  await rejects(sessionService.rotate(ctx, first), 'SESSION_REUSED');
  assert.ok(stored().revokedAt instanceof Date);
});

test('a token older than the replaced one is not accepted', async () => {
  const first = login();
  const second = await sessionService.rotate(ctx, first);
  await sessionService.rotate(ctx, second.refreshToken);

  await rejects(sessionService.rotate(ctx, first), 'SESSION_ENDED');
});

test('two refreshes with the same token at once both succeed instead of ending the session', async () => {
  const first = login();
  const [a, b] = await Promise.all([sessionService.rotate(ctx, first), sessionService.rotate(ctx, first)]);

  assert.notEqual(a.refreshToken, b.refreshToken);
  assert.equal(stored().generation, 3);
  assert.equal(stored().revokedAt, undefined);
  assert.deepEqual(audits, []);
});

test('authenticate keeps the retry window of a newer rotation', async () => {
  const first = login();
  const second = await sessionService.rotate(ctx, first);
  const staleToken = tokens.signAccessToken(staff, second.session);
  await sessionService.rotate(ctx, second.refreshToken);

  await assert.rejects(sessionService.authenticate(staleToken), /replaced by a newer one/);
  assert.ok(stored().retryUntil instanceof Date);
});

// ---------- activity reported with a refresh ----------

test('a refresh alone is not activity', async () => {
  const before = new Date(Date.now() - 5 * MINUTE);
  const first = login({ lastUsedAt: before });
  await sessionService.rotate(ctx, first);
  assert.equal(stored().lastUsedAt.getTime(), before.getTime());
});

test('a refresh that reports recent use of the page moves lastUsedAt to that moment', async () => {
  const first = login({ lastUsedAt: new Date(Date.now() - 10 * MINUTE) });
  await sessionService.rotate(ctx, first, { idleSeconds: '30' });
  const age = Date.now() - stored().lastUsedAt.getTime();
  assert.ok(age >= 30 * 1000 && age < 35 * 1000, String(age));
});

test('activity never moves lastUsedAt back, and bad values are ignored', async () => {
  const recent = new Date(Date.now() - 10 * 1000);
  for (const idleSeconds of ['120', 'abc', '-1', '1.5', '999999', '']) {
    const first = login({ lastUsedAt: recent });
    await sessionService.rotate(ctx, first, { idleSeconds });
    assert.equal(stored().lastUsedAt.getTime(), recent.getTime(), idleSeconds);
  }
});

test('reported activity cannot bring back a session that is already idle', async () => {
  const first = login({ lastUsedAt: new Date(Date.now() - 16 * MINUTE) });
  await rejects(sessionService.rotate(ctx, first, { idleSeconds: '0' }), 'SESSION_IDLE');
  assert.ok(stored().revokedAt instanceof Date);
});

// ---------- error codes ----------

test('refusals carry a code the admin app can explain', async () => {
  login();
  await rejects(sessionService.rotate(ctx, null), 'NO_REFRESH_TOKEN');
  await rejects(sessionService.rotate(ctx, tokens.createRefreshToken()), 'SESSION_ENDED');

  const old = login({ createdAt: new Date(Date.now() - 9 * 60 * MINUTE) });
  await rejects(sessionService.rotate(ctx, old), 'SESSION_MAX_LENGTH');
});

// ---------- origin check of POST /auth/refresh ----------

test('the origin check ignores a trailing slash or capitals in CORS_ORIGINS and names its refusal', () => {
  const checkOrigin = require('../src/middlewares/checkOrigin');
  const saved = process.env.CORS_ORIGINS;
  process.env.CORS_ORIGINS = 'HTTP://LOCALHOST:5173/ , https://admin.example.com';
  const run = (origin) => {
    let result;
    checkOrigin({ get: () => origin }, {}, (err) => {
      result = err;
    });
    return result;
  };
  try {
    assert.equal(run('http://localhost:5173'), undefined);
    assert.equal(run('https://admin.example.com'), undefined);
    assert.equal(run(undefined), undefined);
    const refused = run('http://evil.example');
    assert.equal(refused.statusCode, 403);
    assert.equal(refused.code, 'ORIGIN_NOT_ALLOWED');
  } finally {
    process.env.CORS_ORIGINS = saved;
  }
});
