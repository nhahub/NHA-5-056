// Login sessions (ADR-028): one per device. Starting them, checking them on every request (protect) and on refresh,
// rotating the refresh token, listing and ending them. The limits come from SESSION_POLICY and the staff's CURRENT
// role in the database, so a new role applies at once. They are checked here on every use, not left to the TTL index.
// No Express here: controllers/helpers/sessionResponse.js turns a new session into the cookie + JSON answer.

const mongoose = require('mongoose');
const Staff = require('../models/staffModel');
const Session = require('../models/sessionModel');
const AppError = require('../utils/appError');
const { MINUTE, HOUR } = require('../utils/time');
const tokens = require('../security/tokens');
const auditService = require('./auditService');
const { SESSION_POLICY, MFA } = require('../constants');

const MESSAGES = {
  ended: 'Your session has ended. Please log in again.',
  mfa: 'Two-factor authentication is required for your account. Please log in again to set it up.',
  password: 'The password was changed recently. Please log in again.',
  max: 'Your session reached its maximum length. Please log in again.',
  idle: 'Your session expired after inactivity. Please log in again.',
};
exports.SESSION_ENDED = MESSAGES.ended;

// ---------- the limits ----------

// Clean-up time for new sessions: the longest maximum of any role, so clean-up never cuts a session that is
// still allowed. The real end is checked by checkSession.
exports.cleanupDate = () =>
  new Date(Date.now() + Math.max(...Object.values(SESSION_POLICY).map((policy) => policy.maxHours)) * HOUR);

// When the session reaches the maximum length of this role (counted from login, ADR-028)
exports.endsAt = (session, role) => new Date(session.createdAt.getTime() + SESSION_POLICY[role].maxHours * HOUR);

// Milliseconds left before that moment (the refresh cookie never lives longer than this)
exports.timeLeft = (session, role) => exports.endsAt(session, role).getTime() - Date.now();

// Query conditions for the sessions that are still inside the limits of this role (GET /auth/sessions).
// mongoose.trusted: these $gt are ours, not user input, so sanitizeFilter must let them through.
exports.aliveConditions = (role) => ({
  revokedAt: null,
  createdAt: mongoose.trusted({ $gt: new Date(Date.now() - SESSION_POLICY[role].maxHours * HOUR) }),
  lastUsedAt: mongoose.trusted({ $gt: new Date(Date.now() - SESSION_POLICY[role].idleMinutes * MINUTE) }),
});

// null if the session can be used. Otherwise a 401 error to send back.
// An idle or too old session is also ended for good, so it can never come back.
exports.checkSession = async (session, staff) => {
  let reason = null;
  if (!session || session.revokedAt || !session.staff.equals(staff._id)) reason = 'ended';
  // The CURRENT role needs two-factor and it is off (a session from before, a promotion, a reset): ADR-025
  else if (MFA.requiredRoles.includes(staff.role) && !staff.mfaEnabled) reason = 'mfa';
  else if (exports.timeLeft(session, staff.role) <= 0) reason = 'max';
  // Started before the last password change (even one made outside the API): a refresh must not keep it alive
  else if (staff.passwordChangedAt && session.createdAt < staff.passwordChangedAt) reason = 'password';
  else if (Date.now() - session.lastUsedAt.getTime() >= SESSION_POLICY[staff.role].idleMinutes * MINUTE) {
    reason = 'idle';
  }
  if (!reason) return null;

  if (reason !== 'ended') await Session.updateOne({ _id: session._id }, { revokedAt: new Date() });
  return new AppError(MESSAGES[reason], 401);
};

// ---------- starting a session ----------

// Creates the session of this device. Returns { session, refreshToken }: the caller sends the cookie.
exports.createSession = async (ctx, staff) => {
  const refreshToken = tokens.createRefreshToken();
  const session = await Session.create({
    staff: staff._id,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    tokenHash: tokens.hashToken(refreshToken),
    expiresAt: exports.cleanupDate(),
  });
  return { session, refreshToken };
};

// The last step of a login (after the password, and after the code for two-factor accounts)
exports.finishLogin = async (ctx, staff) => {
  await Staff.updateOne({ _id: staff._id }, { lastLoginAt: new Date() });
  await auditService.record(ctx, 'login.success', { actor: staff._id });
  return exports.createSession(ctx, staff);
};

// Ends every session of the account, then starts a new one for this device (two-factor turned on or off).
// Returns { staff, session, refreshToken } with the staff read again.
exports.restartSessions = async (ctx, staffId) => {
  await Session.revokeAll(staffId);
  const staff = await Staff.findById(staffId);
  return { staff, ...(await exports.createSession(ctx, staff)) };
};

// ---------- using a session ----------

// Every protected request (middlewares/authenticate.js). The token is only a pointer to the session: the session
// must be active, belong to this staff, be inside the limits of the CURRENT role and be at the same generation.
// Returns { staff, session }, or throws a 401 (a bad or expired JWT throws too: the error handler makes it a 401).
exports.authenticate = async (accessToken) => {
  const decoded = tokens.verifyAccessToken(accessToken);
  if (!decoded.sub || !decoded.sid || !Number.isInteger(decoded.gen)) {
    throw new AppError('Invalid token. Please log in again.', 401); // e.g. a token from before this version
  }

  // Deactivated staff are invisible to find queries, so they stop here immediately
  const [staff, session] = await Promise.all([Staff.findById(decoded.sub), Session.findById(decoded.sid)]);
  if (!staff) throw new AppError('This staff account no longer exists or was deactivated.', 401);

  // Ended (logout, revoke, ...), older than the role allows, or idle too long
  const problem = await exports.checkSession(session, staff);
  if (problem) throw problem;

  // A refresh happened after this token was made (maybe in another tab): only the newest access token works
  if (session.generation !== decoded.gen) {
    throw new AppError('This access token was replaced by a newer one. Refresh it to continue.', 401);
  }
  if (staff.changedPasswordAfter(decoded.iat)) {
    throw new AppError('The password was changed recently. Please log in again.', 401);
  }

  // Normal activity keeps the session alive (idle timeout). At most one write per minute.
  if (Date.now() - session.lastUsedAt > MINUTE) {
    await Session.updateOne({ _id: session._id }, { lastUsedAt: new Date() });
  }
  return { staff, session };
};

// POST /auth/refresh. Rotation (ADR-028): every refresh gives a new access token AND a new refresh token, and the
// old one dies. An old refresh token coming back means someone copied it, so the whole session is ended.
// A refresh is not activity: lastUsedAt does not move, so the idle timeout keeps counting.
// Every refusal is a 401 AppError (the controller then deletes the cookie). Returns { staff, session, refreshToken }.
exports.rotate = async (ctx, refreshToken) => {
  // Missing or not shaped like one of our tokens. Its own message (not protect's), so it is clear this came from refresh.
  if (!refreshToken) throw new AppError('No refresh token was sent. Please log in again.', 401);

  const hash = tokens.hashToken(refreshToken);
  const session = await Session.findOne({
    $or: [{ tokenHash: hash }, { previousTokenHash: hash }],
  }).select('+tokenHash');
  if (!session) throw new AppError(MESSAGES.ended, 401);

  // Deactivated staff are invisible to find queries (and their sessions were already revoked)
  const staff = await Staff.findById(session.staff);
  if (!staff) throw new AppError('This staff account no longer exists or was deactivated.', 401);

  // Ended, older than the CURRENT role allows, or idle too long
  const problem = await exports.checkSession(session, staff);
  if (problem) throw problem;

  const endAsStolen = async () => {
    await Session.updateOne({ _id: session._id }, { revokedAt: new Date() });
    await auditService.record(ctx, 'refresh.reuse_detected', { target: session.staff });
    return new AppError('This login was used from another place, so it was ended for your safety. Please log in again.', 401);
  };

  // The previous refresh token of a live session came back: reuse
  if (session.tokenHash !== hash) throw await endAsStolen();

  // One conditional update: it only matches while this token is still the current one. If it matches nothing,
  // another request used the same token first. ADR-028 has no grace window, so that is reuse too.
  const newRefreshToken = tokens.createRefreshToken();
  const rotated = await Session.findOneAndUpdate(
    { _id: session._id, tokenHash: hash, generation: session.generation, revokedAt: null },
    {
      tokenHash: tokens.hashToken(newRefreshToken),
      previousTokenHash: hash,
      $inc: { generation: 1 },
    },
    { returnDocument: 'after' }
  );
  if (!rotated) throw await endAsStolen();

  return { staff, session: rotated, refreshToken: newRefreshToken };
};

// ---------- my sessions ----------

// GET /auth/sessions: my open sessions, most recently used first
exports.listMine = async (staff, currentSessionId) => {
  const sessions = await Session.find({ staff: staff._id, ...exports.aliveConditions(staff.role) }).sort({ lastUsedAt: -1 });
  return sessions.map((session) => {
    const data = session.toObject();
    delete data.expiresAt; // clean-up time only, not when the session really ends
    return {
      ...data,
      endsAt: exports.endsAt(session, staff.role), // the latest moment this session can live
      current: session._id.equals(currentSessionId), // the device that sent this request
    };
  });
};

// DELETE /auth/sessions/:id: ends one of my sessions (for example a device I lost).
// Returns { thisDevice: true } when it was the session of the device that asked (its cookie is dead too).
exports.revokeOne = async (ctx, sessionId) => {
  const session = await Session.findOneAndUpdate(
    { _id: sessionId, staff: ctx.staff._id, revokedAt: null },
    { revokedAt: new Date() }
  );
  if (!session) throw new AppError('No open session found with that ID', 404);
  await auditService.record(ctx, 'session.revoked');
  return { thisDevice: session._id.equals(ctx.session._id) };
};

// POST /auth/logout: ends this device's session
exports.logout = async (ctx) => {
  await Session.updateOne({ _id: ctx.session._id }, { revokedAt: new Date() });
  await auditService.record(ctx, 'logout');
};

// POST /auth/logout-all: ends the sessions on every device
exports.logoutAll = async (ctx) => {
  await Session.revokeAll(ctx.staff._id);
  await auditService.record(ctx, 'logout.all');
};
