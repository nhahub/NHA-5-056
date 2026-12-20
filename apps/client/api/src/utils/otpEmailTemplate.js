const BRAND = "Tabibi Go";
const ACCENT = "#0F766E";
const INK = "#0F172A";
const MUTED = "#64748B";
const SURFACE = "#F8FAFC";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const buildOtpEmail = ({ purpose, code }) => {
  const isReset = purpose === "password_reset";
  const subject = isReset ? `${BRAND} — Password reset code` : `${BRAND} — Verify your email`;
  const heading = isReset ? "Reset your password" : "Verify your email";
  const intro = isReset
    ? "Use this code to choose a new password. It expires in 5 minutes."
    : "Use this code to activate your Tabibi Go account. It expires in 5 minutes.";
  const safeCode = escapeHtml(code);

  const text = [
    heading,
    "",
    intro,
    "",
    `Your code: ${code}`,
    "",
    "If you did not request this, you can ignore this email.",
    "",
    `— ${BRAND}`
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background:${SURFACE};font-family:Segoe UI,Tahoma,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SURFACE};padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
            <tr>
              <td style="background:${ACCENT};padding:20px 28px;">
                <p style="margin:0;color:#ffffff;font-size:18px;font-weight:700;letter-spacing:0.02em;">${BRAND}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 12px;color:${INK};font-size:22px;line-height:1.3;">${heading}</h1>
                <p style="margin:0 0 24px;color:${MUTED};font-size:15px;line-height:1.6;">${intro}</p>
                <p style="margin:0 0 8px;color:${MUTED};font-size:12px;letter-spacing:0.12em;text-transform:uppercase;">Verification code</p>
                <p style="margin:0 0 24px;color:${INK};font-size:32px;font-weight:700;letter-spacing:10px;font-variant-numeric:tabular-nums;">${safeCode}</p>
                <p style="margin:0;color:${MUTED};font-size:13px;line-height:1.6;">If you did not request this, you can ignore this email.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
};

module.exports = { buildOtpEmail };
