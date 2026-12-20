// HTTP answers that carry a login session, shared by authController and mfaController.
// The refresh token goes in the HttpOnly cookie and the access token in the JSON body (never the other way).

const tokens = require('../../security/tokens');
const { timeLeft } = require('../../services/sessionService');

// A new access token for this session, plus the staff profile and any extra data (e.g. recovery codes)
const sendAccessToken = (res, statusCode, staff, session, extraData = {}) => {
  const token = tokens.signAccessToken(staff, session);
  res.status(statusCode).json({ status: 'success', token, data: { staff, ...extraData } });
};

// A new (or rotated) session: the refresh cookie lives no longer than the session may, then the access token
const sendSession = (res, statusCode, staff, { session, refreshToken }, extraData) => {
  tokens.setRefreshCookie(res, refreshToken, timeLeft(session, staff.role));
  sendAccessToken(res, statusCode, staff, session, { session, ...extraData });
};

module.exports = { sendSession };
