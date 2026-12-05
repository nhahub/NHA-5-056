// Turns two-factor OFF for the OWNER and ends all of the owner's sessions: for a lost phone with no recovery codes.
// Only Khaled runs it, in his own terminal:   npm run reset-owner-mfa -- --yes
// At the next login the owner must set up Google Authenticator again before getting any session.

const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const Staff = require('../models/staffModel');
const auditService = require('../services/auditService');
const mfaService = require('../services/mfaService');

loadEnv();

// Who did it, for the audit log (there is no logged-in staff in a script)
const SCRIPT = { ip: 'local script', userAgent: 'npm run reset-owner-mfa' };

if (!process.argv.includes('--yes')) {
  console.log('This turns OFF two-factor for the owner and logs the owner out on every device.');
  console.log('To do it, run:  npm run reset-owner-mfa -- --yes');
} else {
  runWithDatabase('Reset', async () => {
    // includeInactive: find the owner even if it was deactivated by hand in the database
    const owners = await Staff.find({ role: 'owner' }).setOptions({ includeInactive: true });
    if (owners.length !== 1) throw new Error(`Expected exactly one owner, found ${owners.length}`);
    const owner = owners[0];

    await mfaService.resetMfa(owner._id);
    await auditService.record(SCRIPT, 'mfa.reset', { target: owner._id });

    console.log(`Two-factor is OFF for the owner (${owner.email}) and every session was ended.`);
    console.log('At the next login the owner sets up Google Authenticator again.');
  });
}
