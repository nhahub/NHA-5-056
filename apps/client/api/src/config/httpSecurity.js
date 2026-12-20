function allowedOrigins(env = process.env) {
  const raw = [env.CLIENT_PUBLIC_URL, ...(env.CLIENT_CORS_ORIGINS || '').split(',')];
  if (env.NODE_ENV !== 'production') raw.push('http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3001', 'http://127.0.0.1:3001');
  return new Set(raw.filter(v => v && v.trim()).map(v => {
    const u = new URL(v.trim());
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.pathname !== '/' || u.search || u.hash) throw new Error('Client origins must be exact HTTP(S) origins.');
    return u.origin;
  }));
}
function trustedProxy(env = process.env) {
  const value = (env.CLIENT_TRUST_PROXY || '').trim();
  if (!value || value === '0' || value === 'false') return false;
  if (value.split(',').some(v => /^(true|\d+|.*\/0|\*)$/i.test(v.trim()))) throw new Error('CLIENT_TRUST_PROXY must name trusted proxy addresses or CIDRs, not a hop count or all proxies.');
  return value;
}
function corsOptions(env = process.env) {
  const allowed = allowedOrigins(env);
  return { credentials: true, origin(origin, cb) {
    if (!origin || allowed.has(origin)) return cb(null, true);
    return cb(Object.assign(new Error('Origin not allowed.'), { statusCode: 403, code: 'ORIGIN_NOT_ALLOWED' }));
  } };
}
function apiSecurityHeaders(req, res, next) {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'no-referrer');
  // Avoid cross-origin resource policy here: explicitly authorized public media may be embedded by the web app.
  if (process.env.NODE_ENV === 'production' && req.secure) res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
}
module.exports = { allowedOrigins, trustedProxy, corsOptions, apiSecurityHeaders };
