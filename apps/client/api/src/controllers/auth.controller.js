const {
  registerUser,
  loginUser,
  refreshAuthToken,
  logoutUser,
  resetPassword: resetPasswordService,
  toPublicUser
} = require("../services/auth.service");
const { setSessionCookie, clearSessionCookie, getCookieSessionToken, getSessionCredential } = require("../utils/sessionCookie");
const { issueCookieResponse, webClient, assertSameOrigin } = require("../utils/browserSession");
const { renewSessionActivity, revokeSessionCredential, decodeSessionCredential } = require("../services/token.service");
const { sessionMetadata } = require("../utils/sessionPolicy");
const { authenticate } = require("../middleware/auth.middleware");

const sendError = (res, error, fallback = "Internal server error.") =>
  res.status(error.statusCode || 500).json({
    success: false,
    ...(error.code ? { code: error.code } : {}),
    ...(error.field ? { field: error.field } : {}),
    ...(error.data ? { data: error.data } : {}),
    message: error.statusCode && error.statusCode < 500 ? (error.message || fallback) : fallback
  });

const sendSessionError = (res, error) => error.statusCode && error.statusCode < 500 ? sendError(res, error) : res.status(500).json({ success: false, code: "SESSION_UNAVAILABLE", message: "Session service unavailable." });

// Register
const register = async (req, res) => {
  try {
    const { fullName, email, phone, password, role } = req.body;

    const result = await registerUser({
      fullName,
      email,
      phone,
      password,
      role
    });

    return res.status(201).json({
      success: true,
      message: "Account created. Please verify your email.",
      data: {
        user: result.user
      }
    });
  } catch (error) {
    console.error("Register Error:", error.code || error.name || "Error");
    return sendError(res, error);
  }
};

// Login
const login = async (req, res) => {
  try {
    if (webClient(req)) assertSameOrigin(req);
    const { identifier, phone, email, password } = req.body;

    const result = await loginUser({
      identifier,
      phone,
      email,
      password
    });

    const sessionFields = await issueCookieResponse(req, res, { ...result.tokens, browserToken: result.browserToken, session: result.session });

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: { user: result.user, ...sessionFields }
    });
  } catch (error) {
    console.error("Login Error:", error.code || error.name || "Error");
    return sendError(res, error);
  }
};

// Existing refresh endpoints: cookie mode renews idle only on explicit interaction.
// Raw-token API clients retain their rotation response contract; passive rotation does not renew idle.
const refreshTokenController = async (req, res) => {
  if (webClient(req)) {
    try {
      assertSameOrigin(req);
      if (req.headers['x-tabibi-session-activity'] !== '1' || !getCookieSessionToken(req) || req.headers.authorization) {
        return res.status(401).json({ success: false, code: 'SESSION_EXPIRED', message: 'No active browser session.' });
      }
      return authenticate(req, res, async () => {
        try {
          if (req.sessionCredentialKind !== "client-browser-session") return res.status(401).json({ success: false, code: "SESSION_EXPIRED", message: "Browser session credential required." });
          if (req.headers["x-tabibi-session-id"] !== String(req.sessionRecord._id)) return res.status(409).json({ success: false, code: "SESSION_CHANGED", message: "The browser session has changed." });
          const renewed = await renewSessionActivity(req.sessionRecord, req.user, req.sessionCredentialExpiresAt);
          if (renewed.browserToken) setSessionCookie(res, renewed.browserToken, renewed.session.credentialExpiresAt);
          res.set('Cache-Control', 'no-store');
          return res.json({ success: true, data: { session: renewed.session } });
        } catch (error) { return sendSessionError(res, error); }
      });
    } catch (error) { return sendSessionError(res, error); }
  }
  try {
    const result = await refreshAuthToken(req.body?.refreshToken, { activity: req.headers["x-tabibi-session-activity"] === "1" });
    res.set('Cache-Control', 'no-store');
    return res.status(200).json({ success: true, message: 'Token refreshed successfully.', data: result });
  } catch (error) { return sendSessionError(res, error); }
};

const logout = async (req, res) => {
  try {
    if (getCookieSessionToken(req)) {
      // A cookie-based browser logout must not be cross-site. Preserve legacy explicit body-token clients.
      if (webClient(req) || req.headers.origin || req.headers['sec-fetch-site']) assertSameOrigin(req);
      const expected = req.headers['x-tabibi-session-id'];
      if (expected) {
        let decoded;
        try { decoded = decodeSessionCredential(getCookieSessionToken(req), 'cookie', { ignoreExpiration: true }); } catch { /* invalid cookies can be cleared */ }
        if (decoded && decoded.sid !== expected) return res.status(409).json({ success: false, code: 'SESSION_CHANGED', message: 'The browser session has changed.' });
      }
      await revokeSessionCredential(getCookieSessionToken(req), 'cookie');
    }
    const credential = getSessionCredential(req);
    if (credential.source === 'bearer') await revokeSessionCredential(credential.token, 'bearer');
    if (req.body?.refreshToken) await logoutUser(req.body.refreshToken);
    clearSessionCookie(res);
    res.set('Cache-Control', 'no-store');
    return res.status(200).json({ success: true, message: 'Logged out successfully.' });
  } catch (error) { return sendSessionError(res, error); }
};

// Reset Password
const resetPasswordController = async (req, res) => {
  try {
    const { resetToken, newPassword } = req.body;

    await resetPasswordService({
      resetToken,
      newPassword
    });

    return res.status(200).json({
      success: true,
      message: "Password reset successfully."
    });
  } catch (error) {
    console.error("Reset Password Error:", error.code || error.name || "Error");
    return sendError(res, error);
  }
};

// Get current user
const getMe = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    return res.status(200).json({
      success: true,
      message: "User profile retrieved successfully.",
      data: {
        session: sessionMetadata(req.sessionRecord, new Date(), req.sessionCredentialExpiresAt),
        user: {
          ...toPublicUser(req.user),
          isActive: req.user.isActive,
          createdAt: req.user.createdAt
        }
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error."
    });
  }
};

module.exports = {
  register,
  login,
  refreshTokenController,
  logout,
  resetPasswordController,
  getMe
};
