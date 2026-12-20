const User = require("../models/User");
const PatientProfile = require("../models/PatientProfile");
const { issueSession } = require("../services/token.service");
const { toPublicUser } = require("../services/auth.service");
const { issueCookieResponse, webClient, assertSameOrigin } = require("../utils/browserSession");

const PENDING_TOKEN_SECRET = process.env.JWT_PENDING_SECRET || process.env.JWT_ACCESS_SECRET || "default_pending_secret";

const googleAuthError = (statusCode, code, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
};

const verifyGoogleIdToken = async (idToken) => {
  const expectedAudience = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!expectedAudience) throw googleAuthError(503, "GOOGLE_NOT_CONFIGURED", "Google sign-in is not configured.");
  if (typeof idToken !== "string" || !idToken || idToken.length > 16384) {
    throw googleAuthError(400, "GOOGLE_TOKEN_INVALID", "idToken is required.");
  }

  const response = await fetch("https://oauth2.googleapis.com/tokeninfo", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ id_token: idToken }),
    signal: AbortSignal.timeout(5000)
  });

  if (!response.ok) {
    throw googleAuthError(401, "GOOGLE_TOKEN_INVALID", "Invalid Google ID token.");
  }

  const decoded = await response.json();
  if (typeof decoded?.sub !== "string" || !decoded.sub || typeof decoded.email !== "string" || !decoded.email.trim() || !["accounts.google.com", "https://accounts.google.com"].includes(decoded.iss) || !Number.isFinite(Number(decoded.exp)) || Number(decoded.exp) <= Date.now() / 1000) {
    throw googleAuthError(400, "GOOGLE_TOKEN_INVALID", "Invalid Google ID token structure.");
  }

  if (decoded.aud !== expectedAudience) {
    throw googleAuthError(401, "GOOGLE_TOKEN_INVALID", "Google token audience mismatch.");
  }

  if (decoded.email_verified !== true && decoded.email_verified !== "true") {
    throw googleAuthError(403, "GOOGLE_TOKEN_INVALID", "Google email must be verified.");
  }

  return {
    googleId: decoded.sub,
    email: decoded.email.toLowerCase().trim(),
    name: decoded.name || ""
  };
};

/**
 * POST /api/auth/google
 * Sign in or sign up with Google
 */
const googleSignIn = async (req, res, next) => {
  try {
    if (webClient(req)) assertSameOrigin(req);
    const idToken = req.body?.idToken || req.body?.credential;
    const role = req.body?.role;
    const googlePayload = await verifyGoogleIdToken(idToken);

    let user = await User.findOne({ googleId: googlePayload.googleId });
    // Never silently attach a Google identity to an existing password account.
    if (!user && await User.findOne({ email: googlePayload.email })) {
      throw googleAuthError(409, "GOOGLE_LINK_REQUIRED", "Please sign in with your existing account method.");
    }

    // 1. Existing user with verified email
    if (user) {
      if (!user.isActive || !["patient", "provider"].includes(user.role)) {
        throw googleAuthError(403, "ACCOUNT_INACTIVE", "This account cannot sign in.");
      }
      if (user.email !== googlePayload.email) {
        throw googleAuthError(409, "GOOGLE_LINK_REQUIRED", "Please contact support to review your account identity.");
      }
      if (!user.fullName && googlePayload.name) {
        user.fullName = googlePayload.name;
      }
      if (!user.emailVerified) {
        user.emailVerified = true;
      }
      await user.save();

      const sessionFields = await issueCookieResponse(req, res, await issueSession(user));

      return res.status(200).json({
        success: true,
        message: "Signed in with Google successfully.",
        data: {
          user: toPublicUser(user),
          isNew: false,
          ...sessionFields
        }
      });
    }

    // 2. New user registration: role is required
    if (!role) {
      return res.status(400).json({
        success: false,
        code: "ROLE_REQUIRED",
        message: "Role is required for new Google sign-up (patient or provider)."
      });
    }

    if (!["patient", "provider"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role. Must be 'patient' or 'provider'."
      });
    }

    // Create user immediately with verified Google email
    user = await User.create({
      fullName: googlePayload.name || undefined,
      email: googlePayload.email,
      googleId: googlePayload.googleId,
      role,
      emailVerified: true,
      isActive: true
    });

    // Automatically create corresponding initial profile
    if (role === "patient") {
      await PatientProfile.create({
        userId: user._id,
        fullName: googlePayload.name || "Google User"
      });
    }

    const sessionFields = await issueCookieResponse(req, res, await issueSession(user));

    return res.status(201).json({
      success: true,
      message: "Google account registered and signed in successfully.",
      data: {
        user: toPublicUser(user),
        isNew: true,
        ...sessionFields
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  googleSignIn,
  PENDING_TOKEN_SECRET
};
