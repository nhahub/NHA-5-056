// Protects two-factor data at rest. The TOTP secret is encrypted with AES-256-GCM using MFA_ENCRYPTION_KEY
// (.env, 32 bytes in base64) and tied to its staff account. Recovery codes are random, shown once, and only
// their SHA-256 hash is stored.

const crypto = require('node:crypto');

const key = () => Buffer.from(process.env.MFA_ENCRYPTION_KEY || '', 'base64'); // length checked in config/env.js

// "v1.<iv>.<tag>.<data>". The staff id is authenticated too (AAD), so a secret copied to another account fails.
exports.encryptSecret = (plainText, staffId) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  cipher.setAAD(Buffer.from(String(staffId)));
  const data = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join('.');
};

exports.decryptSecret = (box, staffId) => {
  const [version, iv, tag, data] = String(box).split('.');
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('Unknown two-factor secret format');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'));
  decipher.setAAD(Buffer.from(String(staffId)));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
};

// 16 characters from 32 easy-to-read ones (no 0/O or 1/I) = 80 random bits, shown as XXXX-XXXX-XXXX-XXXX
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
exports.createRecoveryCodes = (count) =>
  Array.from({ length: count }, () =>
    [...crypto.randomBytes(16)].map((byte) => RECOVERY_ALPHABET[byte % 32]).join('').match(/.{4}/g).join('-')
  );

// Case, spaces and dashes do not matter when the code is typed back
exports.hashRecoveryCode = (code) =>
  crypto.createHash('sha256').update(String(code).toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');
