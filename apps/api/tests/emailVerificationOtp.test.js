const test = require("node:test");
const assert = require("node:assert/strict");

const dbPath = require.resolve("../src/config/db");
let account;
let statements;
let cooldownRows = [];

const client = {
  async query(sql, params = []) {
    const normalized = sql.replace(/\s+/g, " ").trim();
    statements.push({ sql: normalized, params });

    if (normalized === "BEGIN" || normalized === "COMMIT" || normalized === "ROLLBACK") {
      return { rows: [] };
    }
    if (normalized.startsWith("SELECT email_verification_code")) {
      return {
        rows: account
          ? [{
              email_verification_code: account.code,
              code_is_current: account.current,
              email_verification_attempts: account.attempts,
            }]
          : [],
      };
    }
    if (normalized.startsWith("UPDATE users SET is_email_verified = true")) {
      account.code = null;
      account.current = false;
      account.attempts = 0;
      return { rows: [{ id: "user-1", is_email_verified: true }] };
    }
    if (normalized.includes("email_verification_attempts = LEAST(")) {
      account.attempts = Math.min(account.attempts + 1, 5);
      if (account.attempts >= 5) {
        account.code = null;
        account.current = false;
      }
      return { rows: [] };
    }
    throw new Error(`Unexpected test SQL: ${normalized}`);
  },
  release() {},
};

require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async (sql, params = []) => {
      statements.push({ sql: sql.replace(/\s+/g, " ").trim(), params });
      return { rows: cooldownRows };
    },
    pool: { connect: async () => client },
  },
};

const User = require("../src/repositories/user.repository");

test.beforeEach(() => {
  account = {
    code: "123456",
    current: true,
    attempts: 0,
  };
  statements = [];
  cooldownRows = [];
});

test("verification attempt updates lock the account and invalidate the code on miss five", async () => {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    assert.equal(await User.verifyEmailWithOtp("user-1", "wrong"), null);
    assert.equal(account.attempts, attempt);
  }

  assert.equal(account.code, null);
  assert.equal(account.current, false);
  assert.equal(
    statements.filter(({ sql }) => sql.includes("FOR UPDATE")).length,
    5,
  );
  assert.ok(
    statements.some(({ sql }) =>
      sql.includes("email_verification_attempts = LEAST(email_verification_attempts + 1, 5)"),
    ),
  );
  assert.ok(
    statements.some(({ sql }) =>
      sql.includes("WHEN email_verification_attempts + 1 >= 5 THEN NULL"),
    ),
  );
});

test("new codes reset attempts and the database enforces a 60-second per-account resend cooldown", async () => {
  cooldownRows = [];
  assert.equal(
    await User.setEmailVerificationOtp("user-1", "654321", new Date(Date.now() + 900_000)),
    false,
  );

  const sql = statements.at(-1).sql;
  assert.match(sql, /email_verification_attempts = 0/);
  assert.match(sql, /email_verification_sent_at = NOW\(\)/);
  assert.match(sql, /NOW\(\) - INTERVAL '60 seconds'/);

  cooldownRows = [{ id: "user-1" }];
  assert.equal(
    await User.setEmailVerificationOtp("user-1", "654321", new Date(Date.now() + 900_000)),
    true,
  );
});

test("expired and absent codes do not consume attempts", async () => {
  account.current = false;
  assert.equal(await User.verifyEmailWithOtp("user-1", "wrong"), null);
  assert.equal(account.attempts, 0);
  assert.equal(statements.some(({ sql }) => sql.includes("email_verification_attempts = LEAST(")), false);
});
