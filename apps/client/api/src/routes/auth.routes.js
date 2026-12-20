
const express = require("express");
const router = express.Router();

// Auth Controllers
const {
  register,
  login,
  refreshTokenController,
  logout,
  resetPasswordController,
  getMe
} = require("../controllers/auth.controller");

// Auth Middleware
const { authenticate } = require("../middleware/auth.middleware");

// OTP Controllers
const {
  sendVerificationOTP,
  verifyEmail,
  sendPasswordReset,
  verifyPasswordReset
} = require("../controllers/otp.controller");

// Google Auth Controller
const { googleSignIn } = require("../controllers/googleAuth.controller");

// Validations
const {
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
  requestOtpValidation,
  verifyPasswordResetValidation,
  resetPasswordValidation,
  verifyEmailValidation,
  validateRequest
} = require("../middleware/auth.validation");
const { limitOtpRequest, limitOtpVerify } = require("../middleware/otpRateLimit");

const { limitLogin, limitRegister, limitGoogle, limitResetPassword } = require("../middleware/authRateLimit");

// Register
router.post(
  "/register",
  limitRegister,
  registerValidation,
  validateRequest,
  register
);

// Login
router.post(
  "/login",
  limitLogin,
  loginValidation,
  validateRequest,
  login
);

// Refresh Token (contract alias /refresh + legacy /refresh-token)
router.post(
  "/refresh-token",
  refreshTokenController
);
router.post(
  "/refresh",
  refreshTokenController
);

// Google Sign-In (Contract compliant)
router.post(
  "/google",
  limitGoogle,
  googleSignIn
);

// Logout
router.post(
  "/logout",
  logout
);

// Protected test endpoint: Get current user info
router.get(
  "/me",
  authenticate,
  getMe
);

// Email Verification (contract alias /otp/request & /otp/verify + legacy)
router.post(
  "/send-verification-otp",
  limitOtpRequest,
  requestOtpValidation,
  validateRequest,
  sendVerificationOTP
);
router.post(
  "/otp/request",
  limitOtpRequest,
  requestOtpValidation,
  validateRequest,
  sendVerificationOTP
);

router.post(
  "/verify-email",
  limitOtpVerify,
  verifyEmailValidation,
  validateRequest,
  verifyEmail
);
router.post(
  "/otp/verify",
  limitOtpVerify,
  verifyEmailValidation,
  validateRequest,
  verifyEmail
);

// Forgot Password
router.post(
  "/forgot-password",
  limitOtpRequest,
  forgotPasswordValidation,
  validateRequest,
  sendPasswordReset
);

// Verify Password Reset OTP
router.post(
  "/verify-password-reset",
  limitOtpVerify,
  verifyPasswordResetValidation,
  validateRequest,
  verifyPasswordReset
);

// Reset Password
router.post(
  "/reset-password",
  limitResetPassword,
  resetPasswordValidation,
  validateRequest,
  resetPasswordController
);

module.exports = router;
