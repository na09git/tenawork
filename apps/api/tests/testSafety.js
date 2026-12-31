// Loaded by the API test command before any test modules.
// A missing repository stub cannot fall through to the developer's database.
process.env.DATABASE_URL =
  "postgresql://test:test@127.0.0.1:1/tenawork_test_only";
for (const key of ["DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD"]) {
  delete process.env[key];
}
for (const key of [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_SECURE",
  "SMTP_FROM",
]) {
  process.env[key] = "";
}
process.env.EMAIL_PROVIDER = "test-stub";

// Tests can exercise the mail helper, but must never create an SMTP transport.
const nodemailer = require("nodemailer");
nodemailer.createTransport = () => {
  throw new Error("SMTP transports are disabled in API tests");
};
