const test = require("node:test");
const assert = require("node:assert/strict");
const { sendVerificationEmail } = require("../src/services/email.service");

const smtpEnv = {
  NODE_ENV: "production",
  SMTP_HOST: "smtp.test.invalid",
  SMTP_PORT: "587",
  SMTP_SECURE: "false",
  SMTP_USER: "mailer@test.invalid",
  SMTP_PASS: "test-password",
  SMTP_FROM: "TenaWork <mailer@test.invalid>",
  EMAIL_PROVIDER: "test-smtp",
};

test("verification email uses the configured Nodemailer transport and awaits acceptance", async () => {
  let transportOptions;
  let message;
  const result = await sendVerificationEmail("user@test.invalid", "123456", {
    env: smtpEnv,
    transportFactory: (options) => {
      transportOptions = options;
      return {
        sendMail: async (mail) => {
          message = mail;
          return { messageId: "fake-message-id" };
        },
      };
    },
  });

  assert.equal(transportOptions.host, smtpEnv.SMTP_HOST);
  assert.equal(transportOptions.auth.user, smtpEnv.SMTP_USER);
  assert.equal(message.to, "user@test.invalid");
  assert.equal(message.from, smtpEnv.SMTP_FROM);
  assert.match(message.text, /123456/);
  assert.deepEqual(result, { delivered: true, provider: "test-smtp" });
});

test("verification email propagates transport failures", async () => {
  await assert.rejects(
    sendVerificationEmail("user@test.invalid", "123456", {
      env: smtpEnv,
      transportFactory: () => ({
        sendMail: async () => {
          throw new Error("fake SMTP failure");
        },
      }),
    }),
    /fake SMTP failure/,
  );
});

test("production without SMTP fails and never logs the verification code", async () => {
  let logged = false;
  let transportCreated = false;

  await assert.rejects(
    sendVerificationEmail("user@test.invalid", "123456", {
      env: { NODE_ENV: "production" },
      transportFactory: () => {
        transportCreated = true;
        return { sendMail: async () => ({ messageId: "unexpected" }) };
      },
      log: () => {
        logged = true;
      },
    }),
    /not configured/,
  );

  assert.equal(transportCreated, false);
  assert.equal(logged, false);
});
