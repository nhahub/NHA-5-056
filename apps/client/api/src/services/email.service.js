
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",

  auth: {
    user: process.env.SMTP_EMAIL,
    pass: process.env.SMTP_APP_PASSWORD
  }
});

const sendEmail = async ({ to, subject, text, html }) => {
  if (!process.env.SMTP_EMAIL || !process.env.SMTP_APP_PASSWORD) {
    const error = new Error("Email service is not configured.");
    error.statusCode = 500;
    error.code = "EMAIL_NOT_CONFIGURED";
    throw error;
  }

  const info = await transporter.sendMail({
    from: `"Tabibi Go" <${process.env.SMTP_EMAIL}>`,
    to,
    subject,
    text,
    html
  });

  return { messageId: info.messageId, accepted: info.accepted?.length || 0 };
};

module.exports = {
  sendEmail
};
