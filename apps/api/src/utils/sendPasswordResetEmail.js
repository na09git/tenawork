/**
 * Stubbed password reset email sender.
 * When SMTP / transactional email is wired, send a reset link containing
 * `${process.env.CLIENT_URL}/reset-password/${token}` here.
 */
const sendPasswordResetEmail = async (_email, _token) => {
  const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);

  if (!hasSmtp && process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") {
    console.info(
      "[DEV MAIL STUB] Password reset email triggered (SMTP not configured).",
    );
  }
};

module.exports = { sendPasswordResetEmail };
