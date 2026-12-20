// Gives the OWNER a new random password (forgotten password), clears the login lock, and prints the password ONCE.
// Only Khaled runs it, in his own terminal:   npm run reset-owner-password -- --yes
// Every session started before the change stops at once (passwordChangedAt), and the change is in the audit log.

const crypto = require('node:crypto');
const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const Staff = require('../models/staffModel');
const auditService = require('../services/auditService');

loadEnv();

// Who did it, for the audit log (there is no logged-in staff in a script)
const SCRIPT = { ip: 'local script', userAgent: 'npm run reset-owner-password' };

const resetOwnerPassword = async () => {
  const owners = await Staff.find({ role: 'owner' }).setOptions({ includeInactive: true });

  if (owners.length !== 1) {
    throw new Error(`Expected exactly one owner, found ${owners.length}`);
  }

  const owner = owners[0];

  // Generate a new random password
  const newPassword = crypto.randomBytes(18).toString('base64url');

  // Update the owner password
  owner.password = newPassword;
  owner.passwordConfirm = newPassword;

  // Reset failed login attempts and lock
  owner.failedLoginAttempts = 0;
  owner.lockedUntil = undefined;

  // Save triggers the bcrypt hashing middleware (and sets passwordChangedAt)
  await owner.save();
  await auditService.record(SCRIPT, 'password.changed', { target: owner._id });

  console.log('Owner password reset successfully!');
  console.log(`Email: ${owner.email}`);
  console.log(`New Password: ${newPassword}`);
  console.log('SAVE THIS PASSWORD NOW.');
};

// A typo must not replace the owner's password: the --yes flag is required (same as reset-owner-mfa)
if (!process.argv.includes('--yes')) {
  console.log('This gives the owner a NEW random password and logs the owner out on every device.');
  console.log('To do it, run:  npm run reset-owner-password -- --yes');
} else {
  runWithDatabase('Password reset', resetOwnerPassword);
}
