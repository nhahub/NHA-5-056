// TOTP codes, the same ones Google Authenticator shows (RFC 6238): HMAC-SHA1, 6 digits, a new code every 30 seconds.
// Written with node:crypto only (no library). The secret is shared with the app once, as base32 text or a QR link.

const crypto = require('node:crypto');

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;
const DIGITS = 6;

const toBase32 = (buffer) => {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
};

const fromBase32 = (text) => {
  let bits = 0;
  let value = 0;
  const out = [];
  for (const char of text.toUpperCase().replace(/[\s=]/g, '')) {
    const index = BASE32.indexOf(char);
    if (index === -1) throw new Error('The secret is not valid base32');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
      value &= (1 << bits) - 1;
    }
  }
  return Buffer.from(out);
};

// A new random secret: 160 bits, as base32 (32 characters)
exports.createSecret = () => toBase32(crypto.randomBytes(20));

// The number of the current 30-second step
const currentStep = () => Math.floor(Date.now() / 1000 / STEP_SECONDS);

// The 6-digit code of one step
const codeAt = (secretBytes, step) => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac('sha1', secretBytes).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const binary =
    ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(binary % 10 ** DIGITS).padStart(DIGITS, '0');
};
exports.codeAt = (secretBase32, step) => codeAt(fromBase32(secretBase32), step);

// Checks a typed code. The phone clock may be a little off, so the previous and the next step are accepted too.
//   { step }          the code is right and newer than lastUsedStep
//   { replay: true }  the code is right but its step was already used
//   null              wrong code
exports.verifyCode = (secretBase32, code, lastUsedStep = 0) => {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  const secret = fromBase32(secretBase32);
  const now = currentStep();
  let replay = false;
  for (const step of [now - 1, now, now + 1]) {
    if (crypto.timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code))) {
      if (step > lastUsedStep) return { step };
      replay = true;
    }
  }
  return replay ? { replay: true } : null;
};

// The link inside the QR code. Apps also accept the secret typed by hand ("Enter a setup key").
exports.otpauthUrl = (secretBase32, accountName, issuer) => {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const query = new URLSearchParams({ secret: secretBase32, issuer, algorithm: 'SHA1', digits: String(DIGITS), period: String(STEP_SECONDS) });
  return `otpauth://totp/${label}?${query}`;
};
