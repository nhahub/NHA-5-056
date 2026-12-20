const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const RefreshToken = require('../models/RefreshToken');
const { idleTimeoutMs, nextIdleDeadline, liveSessionFilter, sessionMetadata, sessionExpired } = require('../utils/sessionPolicy');

const getAccessTokenSecret = () => {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret === 'default_access_secret_change_in_production')) throw new Error('JWT_ACCESS_SECRET must be configured in production.');
  return secret || 'default_access_secret_change_in_production';
};
const getAccessTokenExpiry = () => process.env.JWT_ACCESS_EXPIRY || '15m';
const getRefreshTokenExpiry = () => process.env.JWT_REFRESH_EXPIRY || '7d';
// jsonwebtoken treats numeric expiresIn as seconds. Require explicit units for strings.
function parseDurationMs(value) {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value * 1000;
  const match = /^(\d+)([smhd])$/.exec(String(value).trim());
  const ms = match && Number(match[1]) * { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2]];
  if (!Number.isSafeInteger(ms) || ms <= 0) throw new Error('Invalid JWT duration. Use a positive duration with s, m, h or d.');
  return ms;
}
const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
const randomToken = () => crypto.randomBytes(40).toString('hex');
const idPattern = /^[a-f0-9]{24}$/i;

function signForSession(user, record, kind) {
  const remaining = Math.floor(new Date(record.expiresAt).getTime() / 1000) - Math.floor(Date.now() / 1000);
  const seconds = kind === 'client-browser-session' ? remaining : Math.min(remaining, Math.floor(parseDurationMs(getAccessTokenExpiry()) / 1000));
  if (seconds <= 0) throw sessionExpired();
  return jwt.sign({ userId: String(user._id), ...(kind === "client-access" ? { role: user.role, email: user.email } : {}), sid: String(record._id), kind }, getAccessTokenSecret(), { algorithm: 'HS256', expiresIn: seconds });
}

// One existing RefreshToken row is the revocable session anchor for both credentials.
// Browser cookie is a persistent, cookie-only session ticket, not a bearer access JWT.
async function issueSession(user) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + parseDurationMs(getRefreshTokenExpiry()));
  const raw = randomToken();
  const record = await RefreshToken.create({ userId: user._id, tokenHash: hashToken(raw), sessionVersion: user.sessionVersion ?? 0, expiresAt, idleExpiresAt: nextIdleDeadline(now, expiresAt) });
  return {
    accessToken: signForSession(user, record, 'client-access'),
    refreshToken: raw,
    browserToken: signForSession(user, record, 'client-browser-session'),
    session: sessionMetadata(record),
  };
}
function verifyAccessToken(token) { return decodeSessionCredential(token, "bearer"); }
function decodeSessionCredential(token, source, { ignoreExpiration = false } = {}) {
  const decoded = jwt.verify(token, getAccessTokenSecret(), { algorithms: ['HS256'], ignoreExpiration });
  if (!Number.isFinite(decoded.exp) || !idPattern.test(decoded.sid || '') || !idPattern.test(decoded.userId || '') || !['client-access', 'client-browser-session'].includes(decoded.kind)) throw sessionExpired();
  if (source === 'bearer' && decoded.kind !== 'client-access') throw sessionExpired();
  // Legacy API consumers may still explicitly use an access JWT as a cookie; it remains short-lived.
  return decoded;
}
async function findLiveSession(decoded, now = new Date()) {
  const record = await RefreshToken.findOne({ _id: decoded.sid, userId: decoded.userId, ...liveSessionFilter(now) });
  if (!record) throw sessionExpired();
  return record;
}
async function renewSessionActivity(record, user, credentialExpiry, now = new Date()) {
  if ((record.sessionVersion ?? 0) !== (user.sessionVersion ?? 0)) throw sessionExpired();
  if (Number(credentialExpiry) <= Number(now)) throw sessionExpired();
  // Existing refresh expiry was rolling, not a hard maximum from login. Reissue the
  // browser ticket near its own expiry; routine interaction only updates the idle field.
  const lifetime = parseDurationMs(getRefreshTokenExpiry());
  const threshold = Math.min(idleTimeoutMs(), Math.floor(lifetime / 2));
  const reissue = Number(credentialExpiry) - Number(now) <= threshold;
  const expiry = reissue ? new Date(Math.max(Number(record.expiresAt), Number(now) + lifetime)) : record.expiresAt;
  // $max is monotonic under concurrent requests. The filter refuses expired/revoked rows.
  const updated = await RefreshToken.findOneAndUpdate({ _id: record._id, userId: record.userId, ...liveSessionFilter(now) }, { $max: { idleExpiresAt: nextIdleDeadline(now, expiry), ...(reissue ? { expiresAt: expiry } : {}) } }, { returnDocument: 'after' });
  if (!updated) throw sessionExpired();
  const browserToken = reissue ? signForSession(user, updated, 'client-browser-session') : null;
  return { record: updated, browserToken, session: sessionMetadata(updated, new Date(), reissue ? updated.expiresAt : credentialExpiry) };
}
async function rotateRefreshToken(rawRefreshToken, { activity = false } = {}) {
  if (typeof rawRefreshToken !== 'string' || !rawRefreshToken) throw Object.assign(new Error('Refresh token is required.'), { statusCode: 400 });
  const tokenHash = hashToken(rawRefreshToken);
  const now = new Date();
  const record = await RefreshToken.findOne({ tokenHash, ...liveSessionFilter(now) }).populate('userId');
  if (!record?.userId) throw sessionExpired();
  const user = record.userId;
  if ((record.sessionVersion ?? 0) !== (user.sessionVersion ?? 0)) throw sessionExpired();
  if (!user.isActive || (user.email && !user.emailVerified)) throw Object.assign(new Error('Account is not active or verified.'), { statusCode: 403, code: 'SESSION_ENDED' });
  const newRefreshToken = randomToken();
  // One winner, same session ID. Preserve rolling refresh expiry; passive rotation never renews idle.
  const rotatedAt = new Date();
  const expiry = new Date(Math.max(Number(record.expiresAt), Number(rotatedAt) + parseDurationMs(getRefreshTokenExpiry())));
  const updated = await RefreshToken.findOneAndUpdate({ _id: record._id, tokenHash, ...liveSessionFilter(rotatedAt) }, { $set: { tokenHash: hashToken(newRefreshToken) }, $max: { expiresAt: expiry, ...(activity ? { idleExpiresAt: nextIdleDeadline(rotatedAt, expiry) } : {}) } }, { returnDocument: 'after' });
  if (!updated) throw sessionExpired();
  return { accessToken: signForSession(user, updated, 'client-access'), refreshToken: newRefreshToken, session: sessionMetadata(updated), user: { id: user._id, fullName: user.fullName || '', email: user.email, phone: user.phone || null, role: user.role, emailVerified: user.emailVerified, phoneVerified: user.phoneVerified } };
}
async function revokeRefreshToken(rawRefreshToken) {
  if (typeof rawRefreshToken !== 'string' || !rawRefreshToken) return false;
  await RefreshToken.findOneAndUpdate({ tokenHash: hashToken(rawRefreshToken), revokedAt: null }, { $set: { revokedAt: new Date() } });
  return true;
}
async function revokeSessionCredential(token, source) {
  if (!token) return;
  let decoded;
  try { decoded = decodeSessionCredential(token, source, { ignoreExpiration: true }); } catch { return; }
  await RefreshToken.findOneAndUpdate({ _id: decoded.sid, userId: decoded.userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}
module.exports = { getAccessTokenSecret, issueSession, verifyAccessToken, decodeSessionCredential, findLiveSession, renewSessionActivity, rotateRefreshToken, revokeRefreshToken, revokeSessionCredential, hashToken, getAccessTokenExpiry, parseDurationMs, idleTimeoutMs };
