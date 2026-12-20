// Two-factor sign-in with Google Authenticator (or any TOTP app), ADR-025.
//   verifyLogin             second login step: mfaToken (from login) + the 6-digit code or a recovery code -> session
//   enrollStart / Confirm   owner / super-admin without two-factor: set it up BEFORE the first session
//   setup / enable / disable / regenerateRecoveryCodes   a logged-in staff manages their own two-factor
//   resetMfa                a higher role (or the owner script) turns it off for a lost phone
// Turning two-factor on or off ends every session of the account and starts a fresh one (ADR-028).

const mongoose = require('mongoose');
const Staff = require('../models/staffModel');
const Session = require('../models/sessionModel');
const MfaCredential = require('../models/mfaCredentialModel');
const AppError = require('../utils/appError');
const { MINUTE } = require('../utils/time');
const totp = require('../security/totp');
const mfaCrypto = require('../security/mfaCrypto');
const tokens = require('../security/tokens');
const auditService = require('./auditService');
const sessionService = require('./sessionService');
const { MFA, CHANGED_MEANWHILE } = require('../constants');

const STEP_EXPIRED = 'Your sign-in step expired or is invalid. Please log in again.';

// ---------- wrong codes: counted per account, then a lock ----------

// 429 while the account's two-factor is locked
const checkNotLocked = (credential) => {
  if (credential.lockedUntil && credential.lockedUntil > Date.now()) {
    const minutes = Math.ceil((credential.lockedUntil - Date.now()) / MINUTE);
    throw new AppError(`Too many wrong codes. Try again in ${minutes} minute(s).`, 429);
  }
};

// Counts one wrong code and always throws: `message` with `status`, or 429 when this was one too many.
// $inc is atomic, so parallel guesses cannot slip past the counter.
const failCode = async (ctx, credential, staffId, { message, status, method }) => {
  const updated = await MfaCredential.findOneAndUpdate(
    { _id: credential._id },
    { $inc: { failedAttempts: 1 } },
    { returnDocument: 'after' }
  );
  await auditService.record(ctx, 'mfa.failed', { target: staffId, meta: { method } });
  if (updated.failedAttempts >= MFA.maxFailures) {
    await MfaCredential.updateOne(
      { _id: credential._id },
      { lockedUntil: new Date(Date.now() + MFA.lockMinutes * MINUTE), failedAttempts: 0 }
    );
    await auditService.record(ctx, 'mfa.locked', { target: staffId });
    throw new AppError(`Too many wrong codes. Two-factor sign-in is locked for ${MFA.lockMinutes} minutes.`, 429);
  }
  throw new AppError(message, status);
};

// ---------- the check shared by every action that needs a code ----------

// Checks code (6 digits) or recoveryCode and uses it up. wrongStatus is 401 before login and
// 403 when logged in (a 401 there would make the frontend think the login expired).
const useSecondFactor = async (ctx, staffId, { code, recoveryCode }, { allowRecovery = true, wrongStatus }) => {
  const hasCode = code !== undefined;
  const hasRecovery = allowRecovery && recoveryCode !== undefined;
  if (hasCode === hasRecovery) {
    throw new AppError(allowRecovery ? 'Send code or recoveryCode (one of them, not both)' : 'Please provide code', 400);
  }

  const credential = await MfaCredential.findOne({ staff: staffId }).select('+secret +recoveryCodeHashes');
  if (!credential?.secret) throw new AppError('Two-factor authentication is not on for this account', 400);
  checkNotLocked(credential);

  const fail = (message, method) => failCode(ctx, credential, staffId, { message, status: wrongStatus, method });

  if (hasCode) {
    const result = totp.verifyCode(mfaCrypto.decryptSecret(credential.secret, staffId), code, credential.lastUsedStep);
    if (!result) return fail('Invalid code', 'totp');
    if (result.replay) return fail('This code was already used. Wait for the next one.', 'totp');
    // Use the step up in one conditional update: two requests with the same code cannot both pass
    const used = await MfaCredential.updateOne(
      { _id: credential._id, lastUsedStep: mongoose.trusted({ $lt: result.step }) },
      { $set: { lastUsedStep: result.step, failedAttempts: 0 }, $unset: { lockedUntil: 1 } }
    );
    if (used.modifiedCount !== 1) return fail('This code was already used. Wait for the next one.', 'totp');
    return { method: 'totp' };
  }

  // A recovery code works once: it is pulled out of the list in the same update that checks it
  if (typeof recoveryCode !== 'string') return fail('Invalid recovery code', 'recovery');
  const hash = mfaCrypto.hashRecoveryCode(recoveryCode);
  const after = await MfaCredential.findOneAndUpdate(
    { _id: credential._id, recoveryCodeHashes: hash },
    { $pull: { recoveryCodeHashes: hash }, $set: { failedAttempts: 0 }, $unset: { lockedUntil: 1 } },
    { returnDocument: 'after' }
  ).select('+recoveryCodeHashes');
  if (!after) return fail('Invalid recovery code', 'recovery');
  const recoveryCodesLeft = after.recoveryCodeHashes.length;
  await auditService.record(ctx, 'mfa.recovery_used', { target: staffId, meta: { recoveryCodesLeft } });
  return { method: 'recovery', recoveryCodesLeft };
};

// ---------- turning it on: shared by setup/enable (logged in) and enroll (before the first session) ----------

// A NEW secret, waiting for its first code. Shown once.
const startPendingSecret = async (staff) => {
  const secret = totp.createSecret();
  const expiresAt = new Date(Date.now() + MFA.setupMinutes * MINUTE);
  await MfaCredential.findOneAndUpdate(
    { staff: staff._id },
    { pendingSecret: mfaCrypto.encryptSecret(secret, staff._id), pendingExpiresAt: expiresAt },
    { upsert: true, setDefaultsOnInsert: true }
  );
  return { secret, otpauthUrl: totp.otpauthUrl(secret, staff.email, MFA.issuer), expiresAt };
};

// The first code from the app turns the pending secret on. Returns the recovery codes (shown once).
const activatePendingSecret = async (ctx, staff, code, wrongStatus) => {
  if (code === undefined) throw new AppError('Please provide code', 400);
  const credential = await MfaCredential.findOne({ staff: staff._id }).select('+pendingSecret');
  if (!credential?.pendingSecret || credential.pendingExpiresAt < Date.now()) {
    throw new AppError('No setup in progress (or it expired). Start the setup again', 400);
  }
  checkNotLocked(credential);

  const result = totp.verifyCode(mfaCrypto.decryptSecret(credential.pendingSecret, staff._id), code, 0);
  if (!result?.step) {
    await failCode(ctx, credential, staff._id, { message: 'Invalid code', status: wrongStatus, method: 'totp' });
  }

  const recoveryCodes = mfaCrypto.createRecoveryCodes(MFA.recoveryCodes);
  // Only matches if this same pending secret is still there (no double enable)
  const activated = await MfaCredential.findOneAndUpdate(
    { _id: credential._id, pendingSecret: credential.pendingSecret },
    {
      $set: {
        secret: credential.pendingSecret,
        enabledAt: new Date(),
        lastUsedStep: result.step,
        recoveryCodeHashes: recoveryCodes.map(mfaCrypto.hashRecoveryCode),
        failedAttempts: 0,
      },
      $unset: { pendingSecret: 1, pendingExpiresAt: 1, lockedUntil: 1 },
    },
    { returnDocument: 'after' }
  );
  if (!activated) throw new AppError(CHANGED_MEANWHILE, 409);

  await Staff.updateOne({ _id: staff._id }, { mfaEnabled: true });
  await auditService.record(ctx, 'mfa.enabled', { actor: staff._id });
  return recoveryCodes;
};

// The account behind an mfaToken, checked again (still active, password not changed since)
const staffFromMfaToken = async (mfaToken, purpose) => {
  const decoded = tokens.verifyMfaToken(mfaToken, purpose);
  if (!decoded) throw new AppError(STEP_EXPIRED, 401);
  // Deactivated staff are invisible to find queries
  const staff = await Staff.findById(decoded.sub);
  if (!staff) throw new AppError('This staff account no longer exists or was deactivated.', 401);
  if (staff.changedPasswordAfter(decoded.iat)) throw new AppError(STEP_EXPIRED, 401);
  return staff;
};

// ---------- second login step ----------

// POST /auth/mfa/verify   { mfaToken, code } or { mfaToken, recoveryCode }. Returns { staff, session, refreshToken }.
exports.verifyLogin = async (ctx, { mfaToken, code, recoveryCode }) => {
  const staff = await staffFromMfaToken(mfaToken, 'mfa_login');
  if (!staff.mfaEnabled) throw new AppError(STEP_EXPIRED, 401);

  await useSecondFactor(ctx, staff._id, { code, recoveryCode }, { wrongStatus: 401 });
  return { staff, ...(await sessionService.finishLogin(ctx, staff)) };
};

// ---------- required roles: set up before the first session ----------

// POST /auth/mfa/enroll/start   (the mfaToken of a login that said mfaSetupRequired). Returns the new secret.
exports.enrollStart = async (ctx, mfaToken) => {
  const staff = await staffFromMfaToken(mfaToken, 'mfa_enroll');
  if (staff.mfaEnabled) throw new AppError('Two-factor authentication is already on', 400);

  const data = await startPendingSecret(staff);
  await auditService.record(ctx, 'mfa.setup_started', { actor: staff._id });
  return data;
};

// POST /auth/mfa/enroll/confirm   { mfaToken, code }
// Turns two-factor on and logs in: the first session, with the recovery codes (shown once).
exports.enrollConfirm = async (ctx, { mfaToken, code }) => {
  const staff = await staffFromMfaToken(mfaToken, 'mfa_enroll');
  if (staff.mfaEnabled) throw new AppError('Two-factor authentication is already on', 400);

  const recoveryCodes = await activatePendingSecret(ctx, staff, code, 401);
  await Session.revokeAll(staff._id); // there should be none: a session must never survive turning two-factor on
  const fresh = await Staff.findById(staff._id);
  return { staff: fresh, recoveryCodes, ...(await sessionService.finishLogin(ctx, fresh)) };
};

// ---------- the logged-in staff manages their own two-factor ----------

// POST /auth/mfa/setup (the route asks for the password). A NEW secret, shown once; active only after enable.
exports.setup = async (ctx) => {
  if (ctx.staff.mfaEnabled) throw new AppError('Two-factor authentication is already on', 400);

  const data = await startPendingSecret(ctx.staff);
  await auditService.record(ctx, 'mfa.setup_started');
  return data;
};

// POST /auth/mfa/enable   { code }: the first code proves the app was set up correctly.
// Returns the recovery codes ONCE and a fresh session (every other device must log in again with a code).
exports.enable = async (ctx, code) => {
  if (ctx.staff.mfaEnabled) throw new AppError('Two-factor authentication is already on', 400);

  const recoveryCodes = await activatePendingSecret(ctx, ctx.staff, code, 403);
  return { recoveryCodes, ...(await sessionService.restartSessions(ctx, ctx.staff._id)) };
};

// POST /auth/mfa/disable   { code } or { recoveryCode } (the route asks for the password).
// Not allowed for the roles that require two-factor (a lost phone is handled by a reset from a higher role).
exports.disable = async (ctx, { code, recoveryCode }) => {
  if (!ctx.staff.mfaEnabled) throw new AppError('Two-factor authentication is not on', 400);
  if (MFA.requiredRoles.includes(ctx.staff.role)) {
    throw new AppError('Two-factor authentication is required for your role and cannot be turned off', 403);
  }

  await useSecondFactor(ctx, ctx.staff._id, { code, recoveryCode }, { wrongStatus: 403 });
  await MfaCredential.deleteOne({ staff: ctx.staff._id });
  await Staff.updateOne({ _id: ctx.staff._id }, { mfaEnabled: false });

  await auditService.record(ctx, 'mfa.disabled');
  return sessionService.restartSessions(ctx, ctx.staff._id);
};

// POST /auth/mfa/recovery-codes   { code } (the route asks for the password). New codes, shown once; the old ones die.
exports.regenerateRecoveryCodes = async (ctx, code) => {
  if (!ctx.staff.mfaEnabled) throw new AppError('Two-factor authentication is not on', 400);

  await useSecondFactor(ctx, ctx.staff._id, { code }, { allowRecovery: false, wrongStatus: 403 });
  const recoveryCodes = mfaCrypto.createRecoveryCodes(MFA.recoveryCodes);
  await MfaCredential.updateOne(
    { staff: ctx.staff._id },
    { recoveryCodeHashes: recoveryCodes.map(mfaCrypto.hashRecoveryCode) }
  );

  await auditService.record(ctx, 'mfa.recovery_regenerated', { meta: { recoveryCodesLeft: recoveryCodes.length } });
  return recoveryCodes;
};

// Turns two-factor OFF for one staff account and ends all of its sessions (lost phone and no recovery codes).
// Used by PATCH /staff/:id/mfa/reset (staffService) and src/scripts/resetOwnerMfa.js (the owner).
// If the role requires two-factor, the next login sets it up again before any session (ADR-025).
exports.resetMfa = async (staffId) => {
  await MfaCredential.deleteOne({ staff: staffId });
  await Staff.updateOne({ _id: staffId }, { mfaEnabled: false });
  await Session.revokeAll(staffId);
};
