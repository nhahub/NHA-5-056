
const {
  sendEmailVerificationOTP,
  verifyEmailOTP,
  sendPasswordResetOTP,
  verifyPasswordResetOTP
} = require("../services/otp.service");
const { issueSession } = require("../services/token.service");
const { toPublicUser } = require("../services/auth.service");
const { issueCookieResponse, webClient, assertSameOrigin } = require("../utils/browserSession");

const sendOtpError = (res, error) =>
  res.status(error.statusCode || 500).json({
    success: false,
    ...(error.code ? { code: error.code } : {}),
    ...(error.retryAfter ? { retryAfter: error.retryAfter } : {}),
    message: error.message || "Internal server error."
  });

const sendVerificationOTP = async (req, res) => {
  try {
    const { email } = req.body;
    await sendEmailVerificationOTP(email);

    return res.status(200).json({
      success: true,
      message: "Verification OTP sent successfully."
    });
  } catch (error) {
    console.error("Send OTP Error:", error.code || error.message);
    return sendOtpError(res, error);
  }
};

const verifyEmail = async (req, res) => {
  try {
    if (webClient(req)) assertSameOrigin(req);
    const { email, code } = req.body;
    const user = await verifyEmailOTP({ email, code });

    const sessionFields = await issueCookieResponse(req, res, await issueSession(user));

    return res.status(200).json({
      success: true,
      message: "Email verified successfully.",
      data: {
        user: toPublicUser(user),
        ...sessionFields
      }
    });
  } catch (error) {
    console.error("Verify Email Error:", error.code || error.message);
    return sendOtpError(res, error);
  }
};

const sendPasswordReset = async (req, res) => {
  try {
    const { email } = req.body;
    await sendPasswordResetOTP(email);

    return res.status(200).json({
      success: true,
      message: "Password reset OTP sent successfully."
    });
  } catch (error) {
    console.error("Password Reset OTP Error:", error.code || error.message);
    return sendOtpError(res, error);
  }
};

const verifyPasswordReset = async (req, res) => {
  try {
    const { email, code } = req.body;
    const resetToken = await verifyPasswordResetOTP({ email, code });

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully.",
      data: {
        resetToken
      }
    });
  } catch (error) {
    console.error("Verify Password Reset Error:", error.code || error.message);
    return sendOtpError(res, error);
  }
};

module.exports = {
  sendVerificationOTP,
  verifyEmail,
  sendPasswordReset,
  verifyPasswordReset
};
