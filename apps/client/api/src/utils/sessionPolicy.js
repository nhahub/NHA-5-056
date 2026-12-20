// Server-owned deadlines. No client timestamps are accepted for extending a session.
const DEFAULT_IDLE_MINUTES = 30;
function idleTimeoutMs(env = process.env) {
  const value = env.SESSION_IDLE_TIMEOUT ?? DEFAULT_IDLE_MINUTES;
  if (!/^\d+$/.test(String(value)) || Number(value) < 1 || Number(value) > 1440) {
    throw new Error('SESSION_IDLE_TIMEOUT must be an integer number of minutes (1-1440).');
  }
  return Number(value) * 60_000;
}
function nextIdleDeadline(now, absolute, timeout = idleTimeoutMs()) {
  return new Date(Math.min(Number(now) + timeout, Number(absolute)));
}
function liveSessionFilter(now) {
  return { revokedAt: null, expiresAt: { $gt: now }, idleExpiresAt: { $gt: now } };
}
function sessionMetadata(record, now = new Date(), credentialExpiry = record.expiresAt) {
  return {
    id: String(record._id),
    idleExpiresAt: new Date(record.idleExpiresAt).toISOString(),
    credentialExpiresAt: new Date(Math.min(Number(record.expiresAt), Number(credentialExpiry))).toISOString(),
    serverNow: now.toISOString(),
    idleTimeoutMs: idleTimeoutMs(),
  };
}
function sessionExpired() {
  return Object.assign(new Error('Session expired. Please sign in again.'), { statusCode: 401, code: 'SESSION_EXPIRED' });
}
module.exports = { idleTimeoutMs, nextIdleDeadline, liveSessionFilter, sessionMetadata, sessionExpired };
