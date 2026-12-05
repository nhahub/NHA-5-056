// The frontend URLs allowed to call the API from a browser (CORS_ORIGINS in .env, separated by commas).
// Used by cors in app.js and by middlewares/checkOrigin.js (the extra CSRF guard of POST /auth/refresh).

exports.allowedOrigins = () =>
  process.env.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
