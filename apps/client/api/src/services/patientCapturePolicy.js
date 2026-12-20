const crypto = require('node:crypto');
const { httpError } = require('../utils/httpError');
const TTL_MS = 5 * 60 * 1000;
const COOLDOWN_MS = 15 * 1000;
// Keep a consumed, owner-only receipt for delayed desktop synchronization.
// This never extends the lifetime of an open capability.
const RECEIPT_TTL_MS = 10 * 60 * 1000;
const cameraRequired = () => process.env.PATIENT_CAMERA_CAPTURE_REQUIRED === 'true';
const validId = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
const validSecret = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const digest = secret => crypto.createHash('sha256').update(secret).digest('hex');
const newCredentials = () => ({ captureId: crypto.randomBytes(16).toString('hex'), secret: crypto.randomBytes(32).toString('base64url') });
const expired = (row, now = Date.now()) => !row || !(new Date(row.expiresAt).getTime() > now);
const unavailable = () => httpError(409, 'Capture session is unavailable. Generate a new QR code.', 'CAPTURE_UNAVAILABLE');
function assertOpen(row, { captureId, secret }, now = Date.now()) {
  if (!validId(captureId) || !validSecret(secret) || !row || row.captureId !== captureId || expired(row, now) || row.state !== 'open' || !/^[a-f0-9]{64}$/.test(row.secretHash || '')) throw unavailable();
  if (!crypto.timingSafeEqual(Buffer.from(row.secretHash, 'hex'), Buffer.from(digest(secret), 'hex'))) throw unavailable();
  return row;
}
function publicStatus(row, now = Date.now()) {
  if (expired(row, now)) return { state: 'expired' };
  return { state: row.state, expiresAt: row.expiresAt, ...(row.state === 'completed' && row.documentId ? { documentId: String(row.documentId) } : {}) };
}
module.exports = { TTL_MS, COOLDOWN_MS, RECEIPT_TTL_MS, cameraRequired, validId, validSecret, digest, newCredentials, expired, unavailable, assertOpen, publicStatus };
