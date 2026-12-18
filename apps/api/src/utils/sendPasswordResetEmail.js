const nodemailer = require("nodemailer");

function createPasswordResetMailer() {
  const providerName =
    process.env.EMAIL_PROVIDER ||
    (process.env.SMTP_HOST && process.env.SMTP_USER ? "smtp" : "stub");

  const isConfigured = () =>
    Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

  const send = async ({ to, resetUrl, expiresInMinutes = 15 }) => {
    if (isConfigured()) {
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: String(process.env.SMTP_SECURE || "").toLowerCase() === "true",
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      const info = await transport.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to,
        subject: "Set up your TenaWork account",
        text: `Use this link to set your password. It expires in ${expiresInMinutes} minutes: ${resetUrl}`,
        html: `<p>Use the link below to set your password. It expires in ${expiresInMinutes} minutes.</p><p><a href="${resetUrl}">Set your password</a></p>`,
      });
      return { delivered: Boolean(info.messageId), provider: providerName };
    }

    // Log the full reset URL ONLY in local development (never log user emails or tokens in production/test)
    if (process.env.NODE_ENV === "development") {
      console.info(
        `[DEV MAIL] Password reset link (expires in ${expiresInMinutes}m): ${resetUrl}`,
      );
    }

    return { delivered: false, provider: "stub" };
  };

  return {
    providerName,
    isConfigured,
    send,
  };
}

const sendPasswordResetEmail = async (email, token) => {
  const baseClientUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(
    /\/+$/,
    "",
  );
  const resetUrl = `${baseClientUrl}/reset-password/${token}`;
  const mailer = createPasswordResetMailer();
  return mailer.send({
    to: email,
    to: email,
    resetUrl,
    expiresInMinutes: 15,
  });
};

module.exports = {
  createPasswordResetMailer,
  sendPasswordResetEmail,
};
