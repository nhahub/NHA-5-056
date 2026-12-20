// Environment configuration: loads .env once, and checks the variables before anything uses them.
// Messages show variable NAMES only, never values. Used by server.js and by every script in src/scripts and src/dev-data.
// The values live in .env (Khaled's file, never committed); .env.example lists the names.

const path = require('path');
const dotenv = require('dotenv');

const ENV_FILE = path.join(__dirname, '..', '..', '.env'); // apps/admin/api/.env, whatever the cwd

let loaded = false;

// Variables already set in the real environment win over the file (dotenv never overwrites them)
exports.loadEnv = () => {
  if (loaded) return;
  dotenv.config({ path: ENV_FILE, quiet: true });
  loaded = true;
};

// Everything the API server needs. Returns the problems (names only); an empty list means the server can start.
// Token and session lifetimes are not here: they live in SESSION_POLICY (src/constants/security.js).
exports.serverEnvProblems = () => {
  const problems = ['MONGO_URI', 'JWT_SECRET', 'CORS_ORIGINS', 'MFA_ENCRYPTION_KEY']
    .filter((name) => !process.env[name])
    .map((name) => `${name} (missing)`);
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
    problems.push('JWT_SECRET (must be at least 32 characters)');
  }
  // Encrypts the two-factor secrets: exactly 32 random bytes, written in base64
  if (process.env.MFA_ENCRYPTION_KEY && Buffer.from(process.env.MFA_ENCRYPTION_KEY, 'base64').length !== 32) {
    problems.push('MFA_ENCRYPTION_KEY (must be 32 random bytes in base64, see .env.example)');
  }
  return problems;
};

// For scripts: throws "Missing in .env: A, B" when one of these variables is empty
exports.requireEnv = (...names) => {
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Missing in .env: ${missing.join(', ')}`);
};

// Fake-data seeds (src/dev-data) call this first: they refuse to run when NODE_ENV is production
exports.refuseInProduction = () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('this script creates fake data, so it never runs with NODE_ENV=production');
  }
};
