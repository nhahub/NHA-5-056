// The frontend URLs allowed to call the API from a browser (CORS_ORIGINS in .env, separated by commas).
// Used by cors in app.js and by middlewares/checkOrigin.js (the extra CSRF guard of POST /auth/refresh).

// An origin is scheme://host:port. Browsers send it lower-case and without a trailing slash, so a value written as
// "http://localhost:5173/" or "HTTP://LOCALHOST:5173" in .env still matches.
exports.normalizeOrigin = (origin) => String(origin).trim().replace(/\/+$/, '').toLowerCase();

exports.allowedOrigins = () =>
  process.env.CORS_ORIGINS.split(',')
    .map(exports.normalizeOrigin)
    .filter(Boolean);
