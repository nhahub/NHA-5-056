// Refuses browser requests sent from a website that is not in CORS_ORIGINS (403).
// Used on POST /auth/refresh, the only route that trusts a cookie: an extra guard against CSRF next to SameSite=Strict.
// Requests without an Origin header (Postman, curl, another server) are not from a browser page, so they pass.

const AppError = require('../utils/appError');
const { allowedOrigins, normalizeOrigin } = require('../config/cors');

module.exports = (req, res, next) => {
  const origin = req.get('origin');
  if (origin && !allowedOrigins().includes(normalizeOrigin(origin))) {
    return next(new AppError('Requests from this website are not allowed', 403, { code: 'ORIGIN_NOT_ALLOWED' }));
  }
  next();
};
