'use strict';
// Admission budget, not a lifetime storage quota. All authenticated upload paths share it.
const { createHmac } = require('node:crypto');
const { httpError } = require('../utils/httpError');
const WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ATTEMPTS = 50;
const MAX_ACTIVE = 8;
const MAX_PER_USER = 2;
function createBudget({ connection, secret, limit = MAX_ATTEMPTS }) {
  return async identity => {
    const value = secret();
    if (typeof value !== 'string' || value.length < 32 || connection.readyState !== 1 || !connection.db) throw Error('Budget unavailable');
    const id = createHmac('sha256', value).update(JSON.stringify(['client-upload-v1', identity])).digest('hex');
    // Reuse the existing TTL-indexed collection but with a separate key namespace.
    const collection = connection.db.collection('authratecounters');
    const expired = { $lte: [{ $ifNull: ['$expiresAt', new Date(0)] }, '$$NOW'] };
    const update = [{ $set: {
      count: { $cond: [expired, 1, { $min: [limit + 1, { $add: ['$count', 1] }] }] },
      expiresAt: { $cond: [expired, { $add: ['$$NOW', WINDOW_MS] }, '$expiresAt'] },
    } }];
    let row;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        row = await collection.findOneAndUpdate({ _id: id }, update, { upsert: true, returnDocument: 'after', includeResultMetadata: false, timeoutMS: 2500, writeConcern: { w: 'majority' } });
        break;
      } catch (e) { if (e.code !== 11000 || attempt === 2) throw e; }
    }
    if (!row || !Number.isSafeInteger(row.count) || row.count < 1) throw Error('Invalid budget result');
    return row.count <= limit;
  };
}
let budget;
function reserve(identity) {
  if (!budget) budget = createBudget({ connection: require('mongoose').connection, secret: () => require('../services/token.service').getAccessTokenSecret() });
  return budget(identity);
}
function createGuard({ reserveSlot = reserve, maxActive = MAX_ACTIVE, maxPerUser = MAX_PER_USER } = {}) {
  let active = 0;
  const users = new Map();
  return async (req, res, next) => {
    const identity = String(req.user?._id || '');
    if (!/^[a-f0-9]{24}$/i.test(identity)) return next(httpError(401, 'Authentication required.', 'AUTH_REQUIRED'));
    if (active >= maxActive || (users.get(identity) || 0) >= maxPerUser) return next(httpError(429, 'Upload service busy. Please retry.', 'UPLOAD_BUSY'));
    active++; users.set(identity, (users.get(identity) || 0) + 1);
    let released = false;
    const release = () => {
      if (released) return;
      released = true; active--;
      const left = users.get(identity) - 1;
      if (left) users.set(identity, left); else users.delete(identity);
    };
    res.once('finish', release); res.once('close', release);
    try {
      const allowed = await reserveSlot(identity);
      if (released || res.destroyed || res.writableEnded) { release(); return; }
      if (!allowed) { release(); return next(httpError(429, 'Upload allowance reached. Please retry later.', 'UPLOAD_QUOTA_EXCEEDED')); }
    } catch {
      release();
      if (!res.destroyed && !res.writableEnded) return next(httpError(503, 'Upload protection temporarily unavailable.', 'UPLOAD_QUOTA_UNAVAILABLE'));
      return;
    }
    return next();
  };
}
const guard = createGuard();
// Wrap parsers without changing route signatures. Optional non-multipart requests (text reports) bypass.
const protectUpload = (parser, { optional = false } = {}) => (req, res, next) => {
  if (optional && !req.is?.('multipart/form-data')) return parser(req, res, next);
  const length = req.headers?.['content-length'];
  if (length !== undefined && (!/^\d+$/.test(length) || Number(length) > MAX_FILE_BYTES + 128 * 1024)) {
    return next(httpError(413, 'Upload request too large.', 'UPLOAD_TOO_LARGE'));
  }
  return guard(req, res, err => err ? next(err) : parser(req, res, next));
};
module.exports = { createBudget, createGuard, protectUpload, guard, MAX_FILE_BYTES, MAX_ATTEMPTS, WINDOW_MS };
