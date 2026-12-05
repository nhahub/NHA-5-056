
const crypto = require("crypto");

const OTPCode = require("../models/OTPCode");
const User = require("../models/User");
const { sendEmail } = require("./email.service");
const { buildOtpEmail } = require("../utils/otpEmailTemplate");

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

const httpError = (statusCode, code, message, extra = {}) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  Object.assign(error, extra);
  return error;
};

const getOtpSecret = () => {
  const secret = process.env.OTP_SECRET;
  if (!secret) {
    throw httpError(500, "OTP_NOT_CONFIGURED", "OTP service is not configured.");
  }
  return secret;
};

const generateOTP = () => crypto.randomInt(100000, 1000000).toString();

const hashOTP = (email, code, purpose) =>
  crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${email}:${purpose}:${code}`)
    .digest("hex");

const createOTP = async (email, purpose) => {
  const code = generateOTP();
  const codeHash = hashOTP(email, code, purpose);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await OTPCode.create({
    email,
    codeHash,
    purpose,
    expiresAt
  });

  if (process.env.NODE_ENV !== "production") {
    console.log(`[otp:${purpose}] ${email} code=${code}`);
  }

  return code;
};

const deliverOtp = async ({ email, purpose, code, failureMessage }) => {
  const template = buildOtpEmail({ purpose, code });
  try {
    await sendEmail({
      to: email,
      subject: template.subject,
      text: template.text,
      html: template.html
    });
  } catch {
    await OTPCode.deleteOne({
      email,
      purpose,
      codeHash: hashOTP(email, code, purpose)
    });
    throw httpError(502, "EMAIL_SEND_FAILED", failureMessage);
  }
};

const sendEmailVerificationOTP = async (email) => {
  email = email.trim().toLowerCase();

  const user = await User.findOne({ email });
  if (!user) {
    throw httpError(404, "USER_NOT_FOUND", "User not found.");
  }

  if (user.emailVerified) {
    throw httpError(409, "EMAIL_ALREADY_VERIFIED", "Email is already verified.");
  }

  const recentOTP = await OTPCode.findOne({
    email,
    purpose: "email_verification",
    createdAt: { $gt: new Date(Date.now() - RESEND_COOLDOWN_MS) }
  });

  if (recentOTP) {
    const waitMs = RESEND_COOLDOWN_MS - (Date.now() - recentOTP.createdAt.getTime());
    throw httpError(
      429,
      "RATE_LIMITED",
      "Please wait 60 seconds before requesting another OTP.",
      { retryAfter: Math.max(1, Math.ceil(waitMs / 1000)) }
    );
  }

  await OTPCode.deleteMany({
    email,
    purpose: "email_verification",
    consumedAt: null
  });

  const code = await createOTP(email, "email_verification");
  await deliverOtp({
    email,
    purpose: "email_verification",
    code,
    failureMessage: "Failed to send verification email."
  });

  return true;
};

const sendPasswordResetOTP = async (email) => {
  email = email.trim().toLowerCase();

  const user = await User.findOne({ email });
  if (!user) {
    return true;
  }

  const recentOTP = await OTPCode.findOne({
    email,
    purpose: "password_reset",
    createdAt: { $gt: new Date(Date.now() - RESEND_COOLDOWN_MS) }
  });

  if (recentOTP) {
    const waitMs = RESEND_COOLDOWN_MS - (Date.now() - recentOTP.createdAt.getTime());
    throw httpError(
      429,
      "RATE_LIMITED",
      "Please wait 60 seconds before requesting another OTP.",
      { retryAfter: Math.max(1, Math.ceil(waitMs / 1000)) }
    );
  }

  await OTPCode.deleteMany({
    email,
    purpose: "password_reset",
    consumedAt: null
  });

  const code = await createOTP(email, "password_reset");
  await deliverOtp({
    email,
    purpose: "password_reset",
    code,
    failureMessage: "Failed to send password reset email."
  });

  return true;
};

const loadActiveOtp = async ({ email, purpose, invalidMessage }) => {
  const otpRecord = await OTPCode.findOne({
    email,
    purpose,
    consumedAt: null
  })
    .sort({ createdAt: -1 })
    .select("+codeHash");

  if (!otpRecord) {
    throw httpError(400, "OTP_INVALID", invalidMessage);
  }

  const now = new Date();
  if (otpRecord.expiresAt <= now) {
    throw httpError(400, "OTP_EXPIRED", "OTP has expired.");
  }

  if (otpRecord.attempts >= MAX_ATTEMPTS) {
    throw httpError(429, "OTP_MAX_ATTEMPTS", "Maximum OTP attempts exceeded.");
  }

  return { otpRecord, now };
};

const rejectMismatchedOtp = async ({ otpRecord, now }) => {
  const updatedOTP = await OTPCode.findOneAndUpdate(
    {
      _id: otpRecord._id,
      consumedAt: null,
      expiresAt: { $gt: now },
      attempts: { $lt: MAX_ATTEMPTS }
    },
    { $inc: { attempts: 1 } },
    { returnDocument: "after" }
  );

  if (!updatedOTP || updatedOTP.attempts >= MAX_ATTEMPTS) {
    throw httpError(429, "OTP_MAX_ATTEMPTS", "Maximum OTP attempts exceeded.");
  }

  throw httpError(400, "OTP_INVALID", "Incorrect OTP.");
};

const hashesMatch = (submittedHash, savedHash) => {
  const submittedBuffer = Buffer.from(submittedHash, "hex");
  const savedBuffer = Buffer.from(savedHash, "hex");
  return (
    submittedBuffer.length === savedBuffer.length &&
    crypto.timingSafeEqual(submittedBuffer, savedBuffer)
  );
};

const verifyEmailOTP = async ({ email, code }) => {
  email = email.trim().toLowerCase();

  const user = await User.findOne({ email });
  if (!user) {
    throw httpError(404, "USER_NOT_FOUND", "User not found.");
  }

  if (user.emailVerified) {
    throw httpError(409, "EMAIL_ALREADY_VERIFIED", "Email is already verified.");
  }

  const { otpRecord, now } = await loadActiveOtp({
    email,
    purpose: "email_verification",
    invalidMessage: "Invalid or expired OTP."
  });

  const submittedHash = hashOTP(email, code, "email_verification");
  if (!hashesMatch(submittedHash, otpRecord.codeHash)) {
    await rejectMismatchedOtp({ otpRecord, now });
  }

  const consumedOTP = await OTPCode.findOneAndUpdate(
    {
      _id: otpRecord._id,
      consumedAt: null,
      expiresAt: { $gt: now },
      attempts: { $lt: MAX_ATTEMPTS }
    },
    { $set: { consumedAt: now } },
    { returnDocument: "after" }
  );

  if (!consumedOTP) {
    throw httpError(400, "OTP_INVALID", "OTP is no longer valid.");
  }

  user.emailVerified = true;
  await user.save();

  return user;
};

const verifyPasswordResetOTP = async ({ email, code }) => {
  email = email.trim().toLowerCase();

  const user = await User.findOne({ email });
  if (!user) {
    throw httpError(400, "OTP_INVALID", "Invalid or expired OTP.");
  }

  const { otpRecord, now } = await loadActiveOtp({
    email,
    purpose: "password_reset",
    invalidMessage: "Invalid or expired OTP."
  });

  const submittedHash = hashOTP(email, code, "password_reset");
  if (!hashesMatch(submittedHash, otpRecord.codeHash)) {
    await rejectMismatchedOtp({ otpRecord, now });
  }

  const resetToken = crypto.randomBytes(32).toString("hex");
  const resetTokenHash = crypto.createHash("sha256").update(resetToken).digest("hex");

  const consumedOTP = await OTPCode.findOneAndUpdate(
    {
      _id: otpRecord._id,
      consumedAt: null,
      expiresAt: { $gt: now },
      attempts: { $lt: MAX_ATTEMPTS }
    },
    {
      $set: {
        consumedAt: now,
        resetTokenHash,
        resetTokenExpiresAt: new Date(now.getTime() + OTP_TTL_MS)
      }
    },
    { returnDocument: "after" }
  );

  if (!consumedOTP) {
    throw httpError(400, "OTP_INVALID", "OTP is no longer valid.");
  }

  return resetToken;
};

module.exports = {
  createOTP,
  hashOTP,
  sendEmailVerificationOTP,
  verifyEmailOTP,
  sendPasswordResetOTP,
  verifyPasswordResetOTP
};
