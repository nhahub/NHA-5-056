const { limiter, emailKey } = require('./authAttemptStore');
const { normalizePhone } = require('../utils/phone');
const phoneKey = v => typeof v === 'string' && v.length <= 64 && !v.includes('@') ? normalizePhone(v) : null;
const identifier = req => req.body?.identifier ?? req.body?.phone ?? req.body?.email;
module.exports = {
  limitLogin: limiter('login', 60, [['email', req => emailKey(identifier(req)), 12], ['phone', req => phoneKey(identifier(req)), 12]]),
  limitRegister: limiter('register', 20, [['email', req => emailKey(req.body?.email), 5], ['phone', req => phoneKey(req.body?.phone), 5]]),
  limitGoogle: limiter('google', 30),
  limitResetPassword: limiter('reset-password', 20)
};
