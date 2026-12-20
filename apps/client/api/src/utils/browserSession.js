const { setSessionCookie, getCookieSessionToken } = require('./sessionCookie');
const { revokeSessionCredential, parseDurationMs, getAccessTokenExpiry } = require('../services/token.service');
const webClient = req => req.headers['x-tabibi-client'] === 'web';
// Browser uses a same-origin rewrite. Fetch Metadata is browser-controlled; older clients
// without it must present the explicitly configured public origin (or a same-host Origin).
function assertSameOrigin(req) {
  const site = req.headers['sec-fetch-site'];
  const origin = req.headers.origin;
  const configured = process.env.CLIENT_PUBLIC_URL;
  let allowedOrigin = false;
  if (origin) {
    try {
      const parsed = new URL(origin);
      allowedOrigin = configured ? parsed.origin === new URL(configured).origin : parsed.host === req.headers.host || (process.env.NODE_ENV !== 'production' && ['http://localhost:3000', 'http://127.0.0.1:3000'].includes(parsed.origin));
    } catch { /* reject malformed origin */ }
  }
  if (site === 'same-origin') return;
  if (!site && allowedOrigin) return;
  throw Object.assign(new Error('Session operation requires a same-origin browser request.'), { statusCode: 403, code: 'SESSION_ORIGIN_REJECTED' });
}
async function issueCookieResponse(req, res, issued) {
  if (webClient(req)) {
    assertSameOrigin(req);
    // A successful replacement login in the same browser supersedes its old session.
    // This also makes an out-of-order renewal response from the prior session unusable.
    await revokeSessionCredential(getCookieSessionToken(req), 'cookie');
    setSessionCookie(res, issued.browserToken, issued.session.credentialExpiresAt);
  } else {
    // Retain the legacy short-lived access-cookie + JSON token contract for direct API clients.
    setSessionCookie(res, issued.accessToken, new Date(Math.min(Date.parse(issued.session.credentialExpiresAt), Date.now() + parseDurationMs(getAccessTokenExpiry()))));
  }
  res.set('Cache-Control', 'no-store');
  return { session: issued.session, ...(!webClient(req) ? { tokens: { accessToken: issued.accessToken, refreshToken: issued.refreshToken } } : {}) };
}
module.exports = { webClient, assertSameOrigin, issueCookieResponse };
