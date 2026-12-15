/**
 * Mail sender abstraction for password reset emails.
 * Wire SMTP or a transactional provider (Resend, SendGrid, Postmark, AWS SES)
 * inside `createPasswordResetMailer()` before enabling reset links in production.
 */
function createPasswordResetMailer() {
  const providerName =
    process.env.EMAIL_PROVIDER ||
    (process.env.SMTP_HOST && process.env.SMTP_USER ? "smtp" : "stub");

  const isConfigured = () =>
    Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

  const send = async ({ resetUrl, expiresInMinutes = 15 }) => {
    if (isConfigured()) {
      // Transport integration point (e.g. nodemailer.createTransport(...).sendMail(...))
      return { delivered: true, provider: providerName };
    }

    // Never log reset links, user emails, or raw reset tokens in production or test logs
    if (process.env.NODE_ENV === "development") {
      console.info(
        `[DEV MAIL STUB] Password reset flow triggered via ${providerName}; link expires in ${expiresInMinutes}m (reset URL length: ${resetUrl.length}).`,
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
    resetUrl,
    expiresInMinutes: 15,
  });
};

module.exports = {
  createPasswordResetMailer,
  sendPasswordResetEmail,
};
