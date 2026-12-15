const sendVerificationEmail = async (email, code) => {
  const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);

  if (!hasSmtp && process.env.NODE_ENV !== "production") {
    console.info(
      `[DEV OTP] Email verification code for ${email}: ${code} (expires in 15m)`,
    );
  }
};

module.exports = { sendVerificationEmail };
