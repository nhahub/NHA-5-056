'use strict';
// Shared Mongo counters across Admin API replicas. Never fall back to process-local counters.
const mongoose = require('mongoose');
const { ipKeyGenerator } = require('express-rate-limit');
const AppError = require('../utils/appError');
const { createStore } = require('./distributedRateStore');
const store = createStore({ connection: mongoose.connection, secret: () => process.env.JWT_SECRET });

function createLimiter(options, counterStore = store) {
  const { scope, windowMs, limit, skipSuccessfulRequests = false, exposeHeaders = true,
    requestWasSuccessful = (_req, res) => res.statusCode < 400,
    keyGenerator = req => ipKeyGenerator(req.ip || req.socket?.remoteAddress || 'unknown'),
  } = options;
  if (!scope || !Number.isSafeInteger(windowMs) || windowMs <= 0 || !Number.isSafeInteger(limit) || limit <= 0) {
    throw new Error('Invalid Admin rate limit configuration');
  }
  return async (req, res, next) => {
    let ticket;
    try {
      const identity = keyGenerator(req);
      if (typeof identity !== 'string' || !identity) throw new Error('Missing counter identity');
      ticket = await counterStore.increment(scope, identity, windowMs);
    } catch {
      // No DB details or identity leakage, and no bypass when the store is down.
      return next(new AppError('Request protection temporarily unavailable. Please try again later.', 503, { code: 'RATE_LIMIT_UNAVAILABLE' }));
    }
    if (exposeHeaders || ticket.count > limit) {
      res.set('RateLimit-Policy', `${limit};w=${Math.ceil(windowMs / 1000)}`);
      res.set('RateLimit', `limit=${limit}, remaining=${Math.max(0, limit - ticket.count)}, reset=${ticket.resetSeconds}`);
    }
    if (ticket.count > limit) {
      res.set('Retry-After', String(ticket.resetSeconds));
      return next(new AppError('Too many requests. Please try again later.', 429, { code: 'RATE_LIMITED' }));
    }
    if (skipSuccessfulRequests) {
      // Pending and aborted requests count; only a completed successful response is refunded.
      res.once('finish', () => {
        Promise.resolve().then(() => requestWasSuccessful(req, res) ? counterStore.refund(ticket) : undefined)
          .catch(() => console.warn('Admin rate counter refund unavailable'));
      });
    }
    return next();
  };
}

// Existing limits and success policies retained.
exports.globalLimiter = createLimiter({ scope: 'global', windowMs: 10 * 60 * 1000, limit: Number(process.env.RATE_LIMIT_GLOBAL_MAX) || 300 });
exports.loginLimiter = createLimiter({ scope: 'login', windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true });
exports.mfaLimiter = createLimiter({ scope: 'mfa', windowMs: 15 * 60 * 1000, limit: 30, skipSuccessfulRequests: true });
exports.reauthLimiter = createLimiter({ scope: 'reauth', windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => !res.locals.wrongPassword,
  keyGenerator: req => req.staff?.id ? String(req.staff.id) : null,
});
exports.catalogMediaLimiter = createLimiter({ scope: 'catalog-media', windowMs: 60 * 1000, limit: 8,
  keyGenerator: req => req.staff?.id ? String(req.staff.id) : null,
});
exports.catalogDailyLimiter = createLimiter({ scope: 'catalog-media-daily', windowMs: 24 * 60 * 60 * 1000, limit: 100, exposeHeaders: false,
  keyGenerator: req => req.staff?.id ? String(req.staff.id) : null,
});
exports.createLimiter = createLimiter;
