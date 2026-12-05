
const User = require("../models/User");
const crypto = require("crypto");
const OTPCode = require("../models/OTPCode");
const { normalizePhone } = require("../utils/phone");
const {
  issueSession,
  rotateRefreshToken,
  revokeRefreshToken
} = require("./token.service");
const { sendEmailVerificationOTP } = require("./otp.service");

// Error with an HTTP status, a machine-readable code and (optionally) the form field it belongs to.
const httpError = (statusCode, code, message, field) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  if (field) error.field = field;
  return error;
};

const emailTakenError = () => httpError(409, "EMAIL_TAKEN", "Email is already registered.", "email");
const phoneTakenError = () => httpError(409, "PHONE_TAKEN", "Phone number is already registered.", "phone");
const invalidCredentialsError = () =>
  httpError(401, "INVALID_CREDENTIALS", "Incorrect phone number or password.", "password");

// The user object every auth response returns.
const toPublicUser = (user) => ({
  id: user._id,
  fullName: user.fullName ?? null,
  email: user.email ?? null,
  phone: user.phone ?? null,
  role: user.role,
  emailVerified: Boolean(user.emailVerified),
  phoneVerified: Boolean(user.phoneVerified),
  providerOnboardingComplete: Boolean(user.providerOnboardingComplete)
});

// Register User
const registerUser = async ({ fullName, email, phone, password, role = "patient" }) => {
  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedPhone = normalizePhone(phone);
  if (!normalizedPhone) {
    throw httpError(400, "VALIDATION_ERROR", "Please enter a valid Egyptian mobile number.", "phone");
  }

  const safeRole = role || "patient";
  if (!["patient", "provider"].includes(safeRole)) {
    throw httpError(400, "VALIDATION_ERROR", "Role must be patient or provider.", "role");
  }

  const [emailExists, phoneExists] = await Promise.all([
    User.exists({ email: normalizedEmail }),
    User.exists({ phone: normalizedPhone })
  ]);

  if (emailExists) throw emailTakenError();
  if (phoneExists) throw phoneTakenError();

  let user;
  try {
    user = await User.create({
      fullName: String(fullName).trim().replace(/\s+/g, " "),
      email: normalizedEmail,
      phone: normalizedPhone,
      password,
      role: safeRole,
      emailVerified: false
    });
  } catch (err) {
    // Race between the existence check and the insert: map the unique-index violation to the same codes.
    if (err?.code === 11000) {
      const key = Object.keys(err.keyPattern || err.keyValue || {})[0];
      throw key === "phone" ? phoneTakenError() : emailTakenError();
    }
    throw err;
  }

  // Do not issue a session until the email OTP is verified.
  try {
    await sendEmailVerificationOTP(normalizedEmail);
  } catch (otpError) {
    console.error("Registration OTP send failed:", otpError.code || otpError.message);
  }

  return {
    user: toPublicUser(user)
  };
};

// Finds the user for a login identifier: an email when it contains "@", otherwise an Egyptian mobile.
const findUserByIdentifier = async (identifier) => {
  const value = typeof identifier === "string" ? identifier.trim() : "";
  if (!value) return null;

  if (value.includes("@")) {
    return User.findOne({ email: value.toLowerCase() }).select("+password");
  }

  const phone = normalizePhone(value);
  if (!phone) return null;

  return User.findOne({ phone }).select("+password");
};

// Login User
const loginUser = async ({ identifier, phone, email, password }) => {
  // 1. Find user (by phone or email) and include password
  const user = await findUserByIdentifier(identifier ?? phone ?? email);

  if (!user || !user.password) {
    throw invalidCredentialsError();
  }

  // 2. Compare password first so the response does not reveal account state to a wrong password
  const isPasswordMatch = await user.comparePassword(password);

  if (!isPasswordMatch) {
    throw invalidCredentialsError();
  }

  // 3. Check email verification — unverified accounts cannot log in.
  // (Phone-only accounts are not created by the Client API registration, which always asks for an email.)
  if (!user.emailVerified) {
    const error = httpError(403, "UNVERIFIED", "Please verify your email before logging in.");
    // Expose the email so the frontend can request a verification OTP even when the user signed in with a phone.
    error.data = { email: user.email };
    throw error;
  }

  // 4. Check account status
  if (!user.isActive) {
    throw httpError(403, "ACCOUNT_INACTIVE", "Your account is inactive.");
  }

  // 5. Generate Access & Refresh tokens
  const issued = await issueSession(user);

  return {
    user: toPublicUser(user),
    tokens: { accessToken: issued.accessToken, refreshToken: issued.refreshToken },
    browserToken: issued.browserToken,
    session: issued.session
  };
};

const refreshAuthToken = async (refreshToken, options) => {
  return rotateRefreshToken(refreshToken, options);
};

const logoutUser = async (refreshToken) => {
  return revokeRefreshToken(refreshToken);
};

const resetPassword = async ({ resetToken, newPassword }) => {
  // 1. Hash the received reset token
  const resetTokenHash = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  const now = new Date();

  // 2. Find and consume the reset token
  const otpRecord = await OTPCode.findOneAndUpdate(
    {
      resetTokenHash,
      resetTokenExpiresAt: { $gt: now },
      resetCompletedAt: null
    },
    {
      $set: {
        resetCompletedAt: now
      }
    },
    {
      returnDocument: "after"
    }
  );

  if (!otpRecord) {
    const error = new Error("Invalid or expired reset token.");
    error.statusCode = 400;
    throw error;
  }

  // 3. Find the user
  const user = await User.findOne({
    email: otpRecord.email
  });

  if (!user) {
    const error = new Error("User not found.");
    error.statusCode = 404;
    throw error;
  }

  // 4. Update password
  user.password = newPassword;
  await user.save();

  return true;
};

module.exports = {
  httpError,
  toPublicUser,
  registerUser,
  loginUser,
  refreshAuthToken,
  logoutUser,
  resetPassword
};
