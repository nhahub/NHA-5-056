// Creates the single owner account (first deployment, or a new database). Run it yourself:  npm run seed
// The owner's password is generated randomly and printed ONCE, so save it right away.
// Safe to run again: it does nothing when an owner already exists. (Was src/dev-data/seed.js.)

const crypto = require('node:crypto');
const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const Staff = require('../models/staffModel');

loadEnv();

runWithDatabase(
  'Seed',
  async () => {
    await Staff.init(); // builds the indexes (unique email, only one owner) before we insert

    // includeInactive: find the owner even if it was deactivated by hand in the database
    const existing = await Staff.findOne({ role: 'owner' }).setOptions({ includeInactive: true });
    if (existing) {
      console.log(`Owner already exists: ${existing.email}`);
      return;
    }

    // 18 random bytes = 24 URL-safe characters
    const password = crypto.randomBytes(18).toString('base64url');
    const owner = await Staff.create({
      name: process.env.OWNER_NAME,
      email: process.env.OWNER_EMAIL,
      password,
      passwordConfirm: password,
      role: 'owner',
    });

    console.log(`Owner created: ${owner.email}`);
    console.log(`Password: ${password}`);
    console.log('SAVE THIS PASSWORD NOW. It is shown only once and cannot be recovered.');
  },
  { requiredEnv: ['MONGO_URI', 'OWNER_NAME', 'OWNER_EMAIL'] }
);
