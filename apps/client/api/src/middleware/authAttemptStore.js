const crypto = require('node:crypto');
const WINDOW_MS = 15 * 60 * 1000;
function clientKey(req) { return req.ip || req.socket?.remoteAddress || 'unknown'; }
function limited(resetAt, now) {
  return Object.assign(new Error('Too many attempts. Please try again later.'), {
    statusCode: 429, code: 'RATE_LIMITED', retryAfter: Math.max(1, Math.ceil((resetAt-now)/1000))
  });
}
async function hit(kind, scope, identity, limit) {
  const now = Date.now();
  const resetAt = (Math.floor(now / WINDOW_MS) + 1) * WINDOW_MS;
  const key = crypto.createHmac('sha256', require('../services/token.service').getAccessTokenSecret()).update(JSON.stringify([kind, scope, identity, resetAt])).digest('hex');
  const Counter = require('../models/AuthRateCounter');
  const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(resetAt) } };
  let row;
  try {
    try { row = await Counter.findOneAndUpdate({ _id: key }, update, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: false, maxTimeMS: 2500 }); }
    catch (e) {
      // Another process can win the first upsert; increment its existing row.
      if (e.code !== 11000) throw e;
      row = await Counter.findOneAndUpdate({ _id: key }, { $inc: { count: 1 } }, { returnDocument: 'after', maxTimeMS: 2500 });
    }
    if (!row || !Number.isSafeInteger(row.count)) throw new Error('Invalid counter');
  } catch {
    throw Object.assign(new Error('Authentication temporarily unavailable.'), { statusCode: 503, code: 'RATE_LIMIT_UNAVAILABLE' });
  }
  if (row.count > limit) throw limited(resetAt, now);
}
function limiter(kind, ipLimit, identities = []) {
  return async (req, res, next) => {
    try {
      await hit(kind, 'ip', clientKey(req), ipLimit);
      for (const [scope, identify, cap] of identities) {
        const value = identify(req);
        if (value) await hit(kind, scope, value, cap);
      }
    } catch (e) {
      if (e.retryAfter) res.set?.('Retry-After', String(e.retryAfter));
      return next(e);
    }
    return next();
  };
}
const emailKey = value => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? value.trim().toLowerCase() : null;
module.exports = { limiter, clientKey, emailKey, hit };
