// Authentication over HTTP: login, refresh, change password, logout and the "my sessions" screens.
// Login creates a session (one per device) and gives two tokens: a short access token in the JSON body and a
// refresh token in an HttpOnly cookie. POST /auth/refresh swaps the refresh token for a new pair (ADR-028).
// The rules live in services/authService.js and services/sessionService.js; this file only reads the request
// and writes the answer. On a two-factor account the login stops after the password (mfaController.js finishes it).

const AppError = require('../utils/appError');
const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const tokens = require('../security/tokens');
const authService = require('../services/authService');
const sessionService = require('../services/sessionService');
const { sendSession } = require('./helpers/sessionResponse');
const { MFA } = require('../constants');

// POST /auth/login   body: { email, password }
exports.login = catchAsync(async (req, res) => {
  const result = await authService.login(requestContext(req), req.body.email, req.body.password);

  // Two-factor account: no session yet. The code from the authenticator app comes next (POST /auth/mfa/verify).
  if (result.step === 'mfa_login') {
    return res.status(200).json({
      status: 'success',
      mfaRequired: true,
      mfaToken: result.mfaToken,
      message: `Enter the 6-digit code from your authenticator app within ${MFA.challengeMinutes} minutes`,
    });
  }
  // Two-factor is required for this role but not set up yet (POST /auth/mfa/enroll/start, then /enroll/confirm)
  if (result.step === 'mfa_enroll') {
    return res.status(200).json({
      status: 'success',
      mfaSetupRequired: true,
      mfaToken: result.mfaToken,
      message: `Two-factor authentication is required for your role. Set it up within ${MFA.setupMinutes} minutes`,
    });
  }
  sendSession(res, 200, result.staff, result);
});

// POST /auth/refresh   (no body: the refresh token comes from the HttpOnly cookie)
// X-Admin-Idle-Seconds (optional): how long ago the person last used the admin page. Sent by the admin app only
// after real input (click, key, scroll), so a tab left open does not keep the session alive by itself.
// Every refusal also deletes the cookie, so the browser stops sending a dead token.
exports.refresh = catchAsync(async (req, res) => {
  let rotated;
  try {
    rotated = await sessionService.rotate(requestContext(req), tokens.readRefreshCookie(req), {
      idleSeconds: req.get('x-admin-idle-seconds'),
    });
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 401) tokens.clearRefreshCookie(res);
    throw err;
  }
  sendSession(res, 200, rotated.staff, rotated);
});

// GET /auth/me
exports.getMe = (req, res) => {
  res.status(200).json({ status: 'success', data: { staff: req.staff } });
};

// PATCH /auth/change-password   body: { currentPassword, newPassword, newPasswordConfirm }
// The route already checked the current password (reauthenticate) and the new one (validators/authValidator.js).
exports.changeMyPassword = catchAsync(async (req, res) => {
  const result = await authService.changePassword(requestContext(req), req.body.newPassword, req.body.newPasswordConfirm);
  sendSession(res, 200, result.staff, result); // every other device was logged out; this one gets a fresh session
});

// POST /auth/logout   (ends this device's session and deletes its refresh cookie)
exports.logout = catchAsync(async (req, res) => {
  await sessionService.logout(requestContext(req));
  tokens.clearRefreshCookie(res);
  res.status(200).json({ status: 'success', message: 'Logged out' });
});

// POST /auth/logout-all   (ends the sessions on every device)
exports.logoutAll = catchAsync(async (req, res) => {
  await sessionService.logoutAll(requestContext(req));
  tokens.clearRefreshCookie(res);
  res.status(200).json({ status: 'success', message: 'Logged out from every device' });
});

// GET /auth/sessions   (my open sessions, most recently used first)
exports.getMySessions = catchAsync(async (req, res) => {
  const sessions = await sessionService.listMine(req.staff, req.authSession._id);
  res.status(200).json({ status: 'success', results: sessions.length, data: { sessions } });
});

// DELETE /auth/sessions/:id   (ends one of my sessions, for example a device I lost)
exports.revokeSession = catchAsync(async (req, res) => {
  const { thisDevice } = await sessionService.revokeOne(requestContext(req), req.params.id);
  if (thisDevice) tokens.clearRefreshCookie(res); // the session of this same device: its refresh cookie is dead too
  res.status(200).json({ status: 'success', message: 'Session ended' });
});
