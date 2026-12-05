// Cloudflare R2 (S3-compatible) configuration for the ADMIN backend.
//
// SECURITY: the Admin backend uses its own Object READ ONLY S3 credentials. The Admin API can therefore only
// generate temporary download (GET/HEAD) URLs - it can never upload, overwrite or delete anything. The
// values live only in .env (never committed) and are never sent to, or embedded in, any frontend.

const { loadEnv } = require('./env');

// Make sure .env is loaded even when this module is required by a script.
loadEnv();

const bool = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  return String(value).toLowerCase() === 'true' || value === '1';
};

const R2_CONFIG = {
  accountId: process.env.R2_ACCOUNT_ID || '',
  endpoint: process.env.R2_ENDPOINT || '',
  bucket: process.env.R2_BUCKET || '',
  region: process.env.R2_REGION || 'auto',
  // Object Read Only credentials for the Admin backend
  accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
  // Configurable presigned-URL lifetime (seconds). Changing .env is enough, no code change.
  downloadExpiresSeconds: Number(process.env.R2_DOWNLOAD_URL_EXPIRES_SECONDS) || 600,
  // Present for parity with the Client config; the Admin backend never uploads.
  uploadExpiresSeconds: Number(process.env.R2_UPLOAD_URL_EXPIRES_SECONDS) || 1800,
  // Basic guard so a misconfigured Admin instance fails loudly instead of silently signing nothing.
  enforceReadOnly: bool(process.env.R2_ENFORCE_READ_ONLY, true)
};

// Returns the NAMES of the missing variables (never the values).
const r2EnvProblems = () => {
  const map = {
    R2_ENDPOINT: 'endpoint',
    R2_BUCKET: 'bucket',
    R2_ACCESS_KEY_ID: 'accessKeyId',
    R2_SECRET_ACCESS_KEY: 'secretAccessKey'
  };
  return Object.keys(map)
    .filter((name) => !R2_CONFIG[map[name]])
    .map((name) => `${name} (missing)`);
};

const isR2Configured = () => r2EnvProblems().length === 0;

module.exports = {
  R2_CONFIG,
  r2EnvProblems,
  isR2Configured
};
