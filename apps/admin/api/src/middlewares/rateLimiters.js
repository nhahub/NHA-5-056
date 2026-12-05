// Request limits. They count per IP address, except reauthLimiter which counts per staff account.
// Hits are kept in memory, so the counters reset when the server restarts.

const rateLimit = require('express-rate-limit');
const AppError = require('../utils/appError');

const createLimiter = (options) =>
  rateLimit({
    standardHeaders: 'draft-7', // sends RateLimit-* headers so the frontend can see the limit
    legacyHeaders: false,
    // answer in our normal error format instead of the library's plain text
    handler: (req, res, next) => next(new AppError('Too many requests. Please try again later.', 429)),
    ...options,
  });

// Every API request: 300 per 10 minutes per IP, unless RATE_LIMIT_GLOBAL_MAX says otherwise (staff working behind one
// office IP share this limit, and a full Postman run sends many requests quickly). The brute-force limits are below.
exports.globalLimiter = createLimiter({ windowMs: 10 * 60 * 1000, limit: Number(process.env.RATE_LIMIT_GLOBAL_MAX) || 300 });

// Login: 20 FAILED attempts per 15 minutes (successful logins are not counted)
exports.loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
});

// Two-factor codes: 30 FAILED tries per 15 minutes per IP. Each account also locks itself after 5 wrong codes
// in a row (mfaController.js), so this one only stops a flood across many accounts.
exports.mfaLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
});

// Actions that ask for the current password again: 10 WRONG passwords per 15 minutes for each staff account.
// It must come after protect (middlewares/authenticate.js), because it needs req.staff.
exports.reauthLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  // only a wrong password counts (authController sets res.locals.wrongPassword). Other 4xx errors do not.
  requestWasSuccessful: (req, res) => !res.locals.wrongPassword,
  keyGenerator: (req) => req.staff.id,
});
