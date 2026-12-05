// Request checks for /auth: the login body and the change-password body.
// Values must be plain strings: this stops {"email": {"$gt": ""}} from ever reaching the database.

const AppError = require('../utils/appError');
const { validate } = require('./common');

// POST /auth/login   { email, password }
exports.login = validate((req) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    throw new AppError('Please provide email and password', 400);
  }
});

// PATCH /auth/change-password   { currentPassword, newPassword, newPasswordConfirm }
// Runs after reauthenticate, which already checked currentPassword.
exports.changePassword = validate((req) => {
  const { currentPassword, newPassword, newPasswordConfirm } = req.body;
  if (typeof newPassword !== 'string' || typeof newPasswordConfirm !== 'string') {
    throw new AppError('Please provide newPassword and newPasswordConfirm', 400);
  }
  if (newPassword === currentPassword) {
    throw new AppError('The new password must be different from the current one', 400);
  }
  req.body = { newPassword, newPasswordConfirm };
});
