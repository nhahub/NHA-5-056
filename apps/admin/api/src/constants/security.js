// Security settings: session rules per role (ADR-028), two-factor (ADR-025) and the login lock.
// They are fixed values of the product, not secrets, so they live in code (secrets stay in .env).

const { ROLES } = require('./roles');

// Session rules for each role (ADR-028). The CURRENT role in the database decides, not the role at login.
//   accessTokenMinutes: life of the access token (JWT). The frontend renews it with POST /auth/refresh.
//   idleMinutes: the session ends after this long without normal activity (a refresh alone does not count,
//     a refresh that reports the person was using the page does: see sessionService.rotate)
//   maxHours: the session ends this long after login, whatever happens. A refresh cannot extend it.
const SESSION_POLICY = {
  owner: { accessTokenMinutes: 5, idleMinutes: 15, maxHours: 8 },
  'super-admin': { accessTokenMinutes: 5, idleMinutes: 15, maxHours: 12 },
  admin: { accessTokenMinutes: 5, idleMinutes: 30, maxHours: 12 },
};
// Fail at startup (not at the first login) if a role was added without session rules
ROLES.forEach((role) => {
  if (!SESSION_POLICY[role]) throw new Error(`SESSION_POLICY has no rules for the role "${role}"`);
});

// Refresh rotation (ADR-028). The answer that carries a new refresh token can get lost: the page reloads while the
// request is running, or the connection drops. The browser then still holds the token that was just replaced. For at
// most this long, and only while the new tokens were never used, that token may come once more and gets a fresh pair.
// It does not move, so retries cannot stretch it. Once the new tokens are used, the old one is dead for good and seeing
// it again ends the session as stolen.
const REFRESH_RETRY_SECONDS = 60;

// Two-factor sign-in with an authenticator app (TOTP, RFC 6238, ADR-025): 6 digits, 30 seconds, SHA-1
const MFA = {
  issuer: 'Tabibi Go Admin', // the name the app shows next to the code
  challengeMinutes: 5, // time to type the code after a correct password
  setupMinutes: 10, // time to confirm the first code after starting the setup
  maxFailures: 5, // wrong codes in a row before the lock
  lockMinutes: 15,
  recoveryCodes: 10, // one-time codes for a lost phone
  // These roles get NO session without two-factor: the first login sets it up, and it cannot be turned off.
  // (ADR-025 asks it for every admin. Khaled chose owner + super-admin; admins may turn it on themselves.)
  requiredRoles: ['owner', 'super-admin'],
};
MFA.requiredRoles.forEach((role) => {
  if (!ROLES.includes(role)) throw new Error(`MFA.requiredRoles has an unknown role "${role}"`);
});

// Wrong passwords in a row before the account is locked, and for how long
const LOGIN_LOCK = { maxFailures: 5, lockMinutes: 15 };

module.exports = { SESSION_POLICY, REFRESH_RETRY_SECONDS, MFA, LOGIN_LOCK };
