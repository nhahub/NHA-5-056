
const { body, validationResult } = require("express-validator");
const { normalizePhone, isEgyptianMobile } = require("../utils/phone");

const sanitizeEmail = (value) => String(value ?? "").trim().toLowerCase();

// Register Validation
const registerValidation = [
  body("fullName")
    .trim()
    .notEmpty()
    .withMessage("Full name is required.")
    .bail()
    .custom((value) => value.split(/\s+/).filter(Boolean).length >= 3)
    .withMessage("Full name must be at least 3 words."),

  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required.")
    .bail()
    .isEmail()
    .withMessage("Please enter a valid email.")
    .customSanitizer(sanitizeEmail),

  // Egyptian mobile (01[0125] + 8 digits). Accepts 01x, +201x, 00201x and Arabic digits; stored as E.164.
  body("phone")
    .notEmpty()
    .withMessage("Phone number is required.")
    .bail()
    .custom((value) => isEgyptianMobile(value))
    .withMessage("Please enter a valid Egyptian mobile number.")
    .bail()
    .customSanitizer((value) => normalizePhone(value)),

  body("password")
    .notEmpty()
    .withMessage("Password is required.")
    .bail()
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters.")
    .matches(/[a-z]/)
    .withMessage("Password must contain a lowercase letter.")
    .matches(/[A-Z]/)
    .withMessage("Password must contain an uppercase letter.")
    .matches(/[0-9]/)
    .withMessage("Password must contain a number."),

  body("role")
    .default("patient")
    .isIn(["patient", "provider"])
    .withMessage("Role must be patient or provider.")
];

// Login Validation
// `identifier` is an email (contains "@") or a phone. The legacy `{ email }` body is still accepted.
const loginValidation = [
  body("identifier")
    .customSanitizer((value, { req }) => {
      const raw = value ?? req.body?.email;
      return typeof raw === "string" ? raw.trim() : "";
    })
    .notEmpty()
    .withMessage("Email or phone number is required.")
    .bail()
    .custom((value) => {
      if (String(value).includes("@")) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value))) {
          throw new Error("Please enter a valid email.");
        }
      } else if (!isEgyptianMobile(value)) {
        throw new Error("Please enter a valid Egyptian mobile number.");
      }
      return true;
    }),

  body("password")
    .notEmpty()
    .withMessage("Password is required.")
];

const forgotPasswordValidation = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required.")
    .bail()
    .isEmail()
    .withMessage("Please enter a valid email.")
    .customSanitizer(sanitizeEmail)
];
const verifyPasswordResetValidation = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required.")
    .bail()
    .isEmail()
    .withMessage("Please enter a valid email.")
    .customSanitizer(sanitizeEmail),

  body("code")
    .notEmpty()
    .withMessage("OTP code is required.")
    .bail()
    .matches(/^\d{6}$/)
    .withMessage("OTP must be exactly 6 digits.")
];
// Reset Password Validation
const resetPasswordValidation = [
  body("resetToken")
    .notEmpty()
    .withMessage("Reset token is required.")
    .bail()
    .isHexadecimal()
    .withMessage("Invalid reset token.")
    .isLength({ min: 64, max: 64 })
    .withMessage("Invalid reset token."),

  body("newPassword")
    .notEmpty()
    .withMessage("New password is required.")
    .bail()
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters.")
    .matches(/[a-z]/)
    .withMessage("Password must contain a lowercase letter.")
    .matches(/[A-Z]/)
    .withMessage("Password must contain an uppercase letter.")
    .matches(/[0-9]/)
    .withMessage("Password must contain a number.")
];


// Verify Email Validation
const verifyEmailValidation = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required.")
    .bail()
    .isEmail()
    .withMessage("Please enter a valid email.")
    .customSanitizer(sanitizeEmail),

  body("code")
    .notEmpty()
    .withMessage("OTP code is required.")
    .bail()
    .matches(/^\d{6}$/)
    .withMessage("OTP must be exactly 6 digits.")
];

// Validate Request
const validateRequest = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const list = errors.array().map((error) => ({
      field: error.path,
      message: error.msg
    }));

    return res.status(400).json({
      success: false,
      code: "VALIDATION_ERROR",
      field: list[0].field,
      message: list[0].message,
      errors: list
    });
  }

  next();
};

module.exports = {
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
  requestOtpValidation: forgotPasswordValidation,
  verifyPasswordResetValidation,
  verifyEmailValidation,
  resetPasswordValidation,
  validateRequest
};