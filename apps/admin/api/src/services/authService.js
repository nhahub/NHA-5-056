// Password steps of authentication: the login (with the lock after wrong passwords and the two-factor branches),
// checking the current password again before a sensitive action, and changing the password.
// The second login step (the authenticator code) is in mfaService.js; sessions are in sessionService.js.

const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const Staff = require('../models/staffModel');
const Session = require('../models/sessionModel');
const AppError = require('../utils/appError');
const { MINUTE } = require('../utils/time');
const tokens = require('../security/tokens');
const auditService = require('./auditService');
const sessionService = require('./sessionService');
const { MFA, LOGIN_LOCK } = require('../constants');

// A wrong email must take as long as a wrong password, so the response time does not reveal which emails exist.
// This hash is used for the comparison when the email is not found.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 12);

// POST /auth/login (email and password are strings: validators/authValidator.js). Returns what comes next:
//   { step: 'mfa_login', mfaToken }    two-factor is on: the code comes next (POST /auth/mfa/verify)
//   { step: 'mfa_enroll', mfaToken }   two-factor is required for the role but not set up: no session yet (ADR-025)
//   { step: 'session', staff, session, refreshToken }   logged in
exports.login = async (ctx, email, password) => {
  const staff = await Staff.findOne({ email }).select('+password');

  // Unknown or deactivated email: same bcrypt work and same message as a wrong password
  if (!staff) {
    await bcrypt.compare(password, DUMMY_HASH);
    await auditService.record(ctx, 'login.failed', { meta: { email: email.slice(0, 254) } });
    throw new AppError('Incorrect email or password', 401);
  }

  if (staff.lockedUntil && staff.lockedUntil > Date.now()) {
    const minutes = Math.ceil((staff.lockedUntil - Date.now()) / MINUTE);
    throw new AppError(`Too many failed attempts. Try again in ${minutes} minute(s).`, 429);
  }

  if (!(await staff.correctPassword(password, staff.password))) {
    // $inc is atomic, so parallel wrong guesses cannot slip past the counter
    const updated = await Staff.findByIdAndUpdate(
      staff._id,
      { $inc: { failedLoginAttempts: 1 } },
      { returnDocument: 'after' }
    );
    await auditService.record(ctx, 'login.failed', { target: staff._id, meta: { email: staff.email } });

    if (updated?.failedLoginAttempts >= LOGIN_LOCK.maxFailures) {
      const lockedUntil = new Date(Date.now() + LOGIN_LOCK.lockMinutes * MINUTE);
      await Staff.updateOne({ _id: staff._id }, { lockedUntil, failedLoginAttempts: 0 });
      await auditService.record(ctx, 'login.locked', { target: staff._id });
      throw new AppError(`Too many failed attempts. The account is locked for ${LOGIN_LOCK.lockMinutes} minutes.`, 429);
    }
    throw new AppError('Incorrect email or password', 401);
  }

  // The password is right: clear the failure counter and the lock
  await Staff.updateOne({ _id: staff._id }, { failedLoginAttempts: 0, $unset: { lockedUntil: 1 } });

  // Two-factor account: no session yet. The code from the authenticator app comes next.
  if (staff.mfaEnabled) {
    await auditService.record(ctx, 'login.mfa_challenge', { actor: staff._id });
    return { step: 'mfa_login', mfaToken: tokens.signMfaToken(staff, 'mfa_login') };
  }

  // Two-factor is required for this role but not set up yet: still no session (ADR-025).
  // The setup comes next (POST /auth/mfa/enroll/start, then /enroll/confirm with the first code).
  if (MFA.requiredRoles.includes(staff.role)) {
    await auditService.record(ctx, 'login.mfa_setup_required', { actor: staff._id });
    return { step: 'mfa_enroll', mfaToken: tokens.signMfaToken(staff, 'mfa_enroll') };
  }

  return { step: 'session', staff, ...(await sessionService.finishLogin(ctx, staff)) };
};

// Checks the current password of a logged-in staff again (middlewares/authorize.js: reauthenticate).
// A wrong password is 403, not 401: a 401 would make the frontend think the login expired and log the user out.
// The error carries wrongPassword = true, so the middleware lets reauthLimiter count it. Returns the staff WITH the hash.
exports.verifyCurrentPassword = async (staffId, currentPassword) => {
  if (typeof currentPassword !== 'string' || !currentPassword) {
    throw new AppError('Please provide your currentPassword', 400);
  }
  const staff = await Staff.findById(staffId).select('+password');
  if (!staff || !(await staff.correctPassword(currentPassword, staff.password))) {
    const error = new AppError('Your current password is incorrect', 403);
    error.wrongPassword = true;
    throw error;
  }
  return staff;
};

// PATCH /auth/change-password (the route already checked the current password and the new one).
// Every device is logged out, and this one gets a fresh session. Returns { staff, session, refreshToken }.
exports.changePassword = async (ctx, newPassword, newPasswordConfirm) => {
  const staff = await Staff.findById(ctx.staff._id).select('+password');
  staff.password = newPassword;
  staff.passwordConfirm = newPasswordConfirm;
  await staff.save(); // hashes it and records passwordChangedAt, so every old token stops working

  await Session.revokeAll(staff._id);
  await auditService.record(ctx, 'password.changed');
  return { staff, ...(await sessionService.createSession(ctx, staff)) };
};
