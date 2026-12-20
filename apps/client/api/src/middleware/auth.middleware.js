const User = require("../models/User");
const { decodeSessionCredential, findLiveSession } = require("../services/token.service");
const { getSessionCredential } = require("../utils/sessionCookie");
const { assertSameOrigin } = require("../utils/browserSession");

/**
 * Authentication Middleware:
 * Extracts JWT from Authorization Bearer header or httpOnly session cookie,
 * validates JWT, verifies user existence and status, and attaches req.user.
 */
const authenticate = async (req, res, next) => {
  try {
    const { token, source } = getSessionCredential(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        code: "UNAUTHORIZED",
        message: "Authentication token missing or invalid format."
      });
    }

    let decoded;
    try {
      decoded = decodeSessionCredential(token, source);
    } catch (err) {
      return res.status(401).json({ success: false, code: "SESSION_EXPIRED", message: "Session expired. Please sign in again." });
    }
    if (source === 'cookie' && decoded.kind === 'client-browser-session' && (req.headers.origin || (req.headers['sec-fetch-site'] && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)))) {
      try { assertSameOrigin(req); }
      catch (err) { return res.status(err.statusCode || 403).json({ success: false, code: err.code, message: err.message }); }
    }
    let session;
    try { session = await findLiveSession(decoded); }
    catch (err) {
      if (err.statusCode === 401) return res.status(401).json({ success: false, code: err.code, message: err.message });
      throw err;
    }

    const expectedSession = req.headers['x-tabibi-session-id'];
    if (source === 'cookie' && expectedSession && expectedSession !== String(session._id)) {
      return res.status(409).json({ success: false, code: 'SESSION_CHANGED', message: 'The browser session has changed.' });
    }
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        code: "SESSION_EXPIRED",
        message: "User account no longer exists."
      });
    }

    if ((session.sessionVersion ?? 0) !== (user.sessionVersion ?? 0)) {
      return res.status(401).json({ success: false, code: "SESSION_EXPIRED", message: "Session expired. Please sign in again." });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        code: "SESSION_ENDED",
        message: "User account is inactive."
      });
    }

    if (user.email && !user.emailVerified) {
      return res.status(403).json({
        success: false,
        code: "UNVERIFIED",
        message: "Please verify your email address."
      });
    }

    // Attach trusted user object and convenience fields
    req.sessionRecord = session;
    req.sessionCredentialSource = source;
    req.sessionCredentialKind = decoded.kind;
    req.sessionCredentialExpiresAt = new Date(decoded.exp * 1000);
    req.user = user;
    req.userId = user._id;
    req.userRole = user.role;

    next();
  } catch (error) {
    console.error("Auth Middleware Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Internal server error during authentication."
    });
  }
};

/**
 * Role-Based Authorization Middleware:
 * Ensures the authenticated user has one of the allowed roles.
 * Usage: authorizeRoles("provider") or authorizeRoles("patient", "provider")
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden: insufficient permissions."
      });
    }
    next();
  };
};

module.exports = {
  authenticate,
  authorizeRoles
};
