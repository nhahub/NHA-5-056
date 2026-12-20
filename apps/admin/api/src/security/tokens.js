// The two login tokens. Access token: a short JWT sent in the Authorization header.
// Refresh token: 256 random bits in an HttpOnly cookie, stored in the database only as a SHA-256 hash (ADR-028).
// No library is needed for the cookie: Express writes it (res.cookie) and we read the Cookie header ourselves.

const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { SESSION_POLICY, MFA } = require('../constants');

// ---------- access token (JWT) ----------

// Carries who (sub), which session (sid) and which refresh generation (gen). Nothing else: role and
// permissions are read from the database on every request.
exports.signAccessToken = (staff, session) =>
  jwt.sign({ sid: session.id, gen: session.generation }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: staff.id,
    jwtid: crypto.randomUUID(),
    expiresIn: SESSION_POLICY[staff.role].accessTokenMinutes * 60, // seconds
  });

// Pinned to HS256, so a forged token (alg: none, ...) is rejected. Throws when the token is bad or expired.
exports.verifyAccessToken = (token) =>
  jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

// ---------- two-factor step tokens ----------

// After a correct password: proves the password step for a few minutes, nothing more.
//   purpose 'mfa_login'   two-factor is on: send the code to /auth/mfa/verify
//   purpose 'mfa_enroll'  two-factor is required but not set up: /auth/mfa/enroll/start then /enroll/confirm
// It has no sid / gen, so protect refuses it, and the purpose claim stops a token being used in the wrong place.
const MFA_TOKEN_MINUTES = { mfa_login: MFA.challengeMinutes, mfa_enroll: MFA.setupMinutes };

exports.signMfaToken = (staff, purpose) =>
  jwt.sign({ purpose }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: staff.id,
    jwtid: crypto.randomUUID(),
    expiresIn: MFA_TOKEN_MINUTES[purpose] * 60,
  });

// The decoded token, or null when it is missing, bad, expired or made for another purpose
exports.verifyMfaToken = (token, purpose) => {
  if (typeof token !== 'string' || !token) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    return decoded.purpose === purpose && decoded.sub ? decoded : null;
  } catch {
    return null;
  }
};

// ---------- refresh token ----------

exports.createRefreshToken = () => crypto.randomBytes(32).toString('base64url'); // 43 characters
exports.hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// In production the __Host- prefix makes the browser refuse the cookie unless it is Secure, has Path=/ and
// no Domain, so another subdomain cannot plant or overwrite it. On your computer (http) a plain cookie is used,
// and it is only sent to /api/v1/auth.
const cookieSettings = () =>
  process.env.NODE_ENV === 'production'
    ? { name: '__Host-refreshToken', options: { httpOnly: true, secure: true, sameSite: 'strict', path: '/' } }
    : { name: 'refreshToken', options: { httpOnly: true, secure: false, sameSite: 'strict', path: '/api/v1/auth' } };

// HttpOnly: JavaScript in the page can never read it. SameSite=Strict: other websites cannot make the browser send it.
exports.setRefreshCookie = (res, token, maxAgeMs) => {
  const { name, options } = cookieSettings();
  res.cookie(name, token, { ...options, maxAge: maxAgeMs });
};

exports.clearRefreshCookie = (res) => {
  const { name, options } = cookieSettings();
  res.clearCookie(name, options);
};

// The refresh token from the Cookie header, or null when it is missing or does not look like one of ours
exports.readRefreshCookie = (req) => {
  const { name } = cookieSettings();
  for (const part of (req.headers.cookie || '').split(';')) {
    const index = part.indexOf('=');
    if (index !== -1 && part.slice(0, index).trim() === name) {
      const value = part.slice(index + 1).trim();
      return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
    }
  }
  return null;
};
