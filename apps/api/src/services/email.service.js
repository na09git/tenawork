const nodemailer = require("nodemailer");

const isSmtpConfigured = (env = process.env) =>
  Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

const createSmtpTransport = ({
  env = process.env,
  transportFactory = nodemailer.createTransport,
} = {}) => {
  if (!isSmtpConfigured(env)) {
    throw new Error("SMTP is not configured");
  }

  return transportFactory({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: String(env.SMTP_SECURE || "").toLowerCase() === "true",
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
};

const sendVerificationEmail = async (
  email,
  code,
  { env = process.env, transportFactory = nodemailer.createTransport, log = console.info } = {},
) => {
  if (!isSmtpConfigured(env)) {
    if (env.NODE_ENV === "production") {
      throw new Error("Email verification delivery is not configured");
    }

    if (env.NODE_ENV === "development") {
      log(`[DEV OTP] Email verification code for ${email}: ${code} (expires in 15m)`);
    }
    return { delivered: false, provider: "stub" };
  }

  const transport = createSmtpTransport({ env, transportFactory });
  const info = await transport.sendMail({
    from: env.SMTP_FROM || env.SMTP_USER,
    to: email,
    subject: "Verify your TenaWork email address",
    text: `Your TenaWork email verification code is ${code}. It expires in 15 minutes.`,
    html: `<p>Your TenaWork email verification code is <strong>${code}</strong>.</p><p>It expires in 15 minutes.</p>`,
  });

  if (!info?.messageId) {
    throw new Error("Email verification message was not accepted for delivery");
  }
  return { delivered: true, provider: env.EMAIL_PROVIDER || "smtp" };
};

module.exports = { createSmtpTransport, isSmtpConfigured, sendVerificationEmail };
