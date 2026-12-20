const { limiter, emailKey } = require('./authAttemptStore');
const email = req => emailKey(req.body?.email);
module.exports = {
  limitOtpRequest: limiter('otp-request', 8, [['email', email, 8]]),
  limitOtpVerify: limiter('otp-verify', 20, [['email', email, 20]])
};
