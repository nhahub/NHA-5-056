// Two-factor sign-in over HTTP (Google Authenticator or any TOTP app), ADR-025.
//   verify                  second login step: mfaToken (from login) + the 6-digit code or a recovery code -> session
//   enroll/start + confirm  owner / super-admin without two-factor: set it up BEFORE the first session
//   setup / enable / disable / recovery-codes   a logged-in staff manages their own two-factor
// The rules live in services/mfaService.js; this file only reads the request and writes the answer.

const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const mfaService = require('../services/mfaService');
const { sendSession } = require('./helpers/sessionResponse');
const { MFA } = require('../constants');

// POST /auth/mfa/verify   body: { mfaToken, code } or { mfaToken, recoveryCode }
exports.verify = catchAsync(async (req, res) => {
  const { mfaToken, code, recoveryCode } = req.body;
  const result = await mfaService.verifyLogin(requestContext(req), { mfaToken, code, recoveryCode });
  sendSession(res, 200, result.staff, result);
});

// POST /auth/mfa/enroll/start   body: { mfaToken }   (the mfaToken of a login that said mfaSetupRequired)
exports.enrollStart = catchAsync(async (req, res) => {
  const data = await mfaService.enrollStart(requestContext(req), req.body.mfaToken);
  res.status(200).json({
    status: 'success',
    message: 'Add this key to Google Authenticator, then send a code to /auth/mfa/enroll/confirm',
    data,
  });
});

// POST /auth/mfa/enroll/confirm   body: { mfaToken, code }
// Turns two-factor on and logs in: the first session, with the recovery codes (shown once).
exports.enrollConfirm = catchAsync(async (req, res) => {
  const { mfaToken, code } = req.body;
  const result = await mfaService.enrollConfirm(requestContext(req), { mfaToken, code });
  sendSession(res, 200, result.staff, result, { recoveryCodes: result.recoveryCodes });
});

// POST /auth/mfa/setup   body: { currentPassword }   (the route asks for the password)
// Gives a NEW secret once. It only becomes active after POST /auth/mfa/enable with a code from the app.
exports.setup = catchAsync(async (req, res) => {
  const data = await mfaService.setup(requestContext(req));
  res.status(200).json({
    status: 'success',
    message: `Add this key to Google Authenticator, then send a code to /auth/mfa/enable within ${MFA.setupMinutes} minutes`,
    data,
  });
});

// POST /auth/mfa/enable   body: { code }   (the first code from the app proves it was added correctly)
// Answers with the recovery codes ONCE, and a fresh session (every other device must log in again with a code).
exports.enable = catchAsync(async (req, res) => {
  const result = await mfaService.enable(requestContext(req), req.body.code);
  sendSession(res, 200, result.staff, result, { recoveryCodes: result.recoveryCodes });
});

// POST /auth/mfa/disable   body: { currentPassword, code } or { currentPassword, recoveryCode }
// Not allowed for the roles that require two-factor (a lost phone is handled by a reset from a higher role).
exports.disable = catchAsync(async (req, res) => {
  const { code, recoveryCode } = req.body;
  const result = await mfaService.disable(requestContext(req), { code, recoveryCode });
  sendSession(res, 200, result.staff, result);
});

// POST /auth/mfa/recovery-codes   body: { currentPassword, code }
// New recovery codes, shown once. The old ones stop working.
exports.regenerateRecoveryCodes = catchAsync(async (req, res) => {
  const recoveryCodes = await mfaService.regenerateRecoveryCodes(requestContext(req), req.body.code);
  res.status(200).json({ status: 'success', data: { recoveryCodes } });
});
