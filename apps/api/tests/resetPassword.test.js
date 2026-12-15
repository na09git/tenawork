const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const http = require("node:http");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";
process.env.CLIENT_URL = "http://localhost:5173";

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async () => ({ rows: [] }),
    pool: {
      connect: async () => ({
        query: async () => ({ rows: [] }),
        release: () => {},
      }),
    },
  },
};

const User = require("../src/repositories/user.repository");
const RefreshToken = require("../src/repositories/refreshToken.repository");
const { sendPasswordResetEmail } = require("../src/utils/sendPasswordResetEmail");
const { generateResetToken } = require("../src/utils/generateTokens");
const app = require("../src/app");

let server;
let baseUrl;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("Dev mail stub logs full reset URL without email only when NODE_ENV=development", async () => {
  const origEnv = process.env.NODE_ENV;
  const origInfo = console.info;
  const logged = [];
  console.info = (...args) => logged.push(args.join(" "));

  try {
    process.env.NODE_ENV = "production";
    await sendPasswordResetEmail("secret@tenawork.et", "tok-prod");
    assert.equal(logged.length, 0);

    process.env.NODE_ENV = "test";
    await sendPasswordResetEmail("secret@tenawork.et", "tok-test");
    assert.equal(logged.length, 0);

    process.env.NODE_ENV = "development";
    await sendPasswordResetEmail("secret@tenawork.et", "tok-dev-123");
    assert.equal(logged.length, 1);
    assert.match(logged[0], /http:\/\/localhost:5173\/reset-password\/tok-dev-123/);
    assert.doesNotMatch(logged[0], /secret@tenawork\.et/);
  } finally {
    process.env.NODE_ENV = origEnv;
    console.info = origInfo;
  }
});

test("POST /auth/reset-password/:token enforces strength, generic 400 errors, single-use, session revocation, no auth tokens, and rate limiting", async () => {
  const origFindByValid = User.findByValidResetToken;
  const origUpdatePassword = User.updatePassword;
  const origRevokeAll = RefreshToken.revokeAllForUser;

  const validToken = generateResetToken("user-reset-1");
  const validHash = crypto.createHash("sha256").update(validToken).digest("hex");
  const expiredToken = jwt.sign(
    { id: "user-reset-1", purpose: "password_reset" },
    process.env.JWT_SECRET,
    { expiresIn: -10 },
  );

  let storedHash = validHash;
  let storedHashUpdated = null;
  const revokedUsers = [];

  User.findByValidResetToken = async (userId, tokenHash) => {
    if (userId === "user-reset-1" && storedHash && tokenHash === storedHash) {
      return { id: "user-reset-1", email: "nurse@tenawork.et" };
    }
    return null;
  };

  User.updatePassword = async (userId, hashedPassword, expectedHash) => {
    if (userId === "user-reset-1" && storedHash && expectedHash === storedHash) {
      storedHash = null;
      storedHashUpdated = hashedPassword;
      return { id: userId };
    }
    return null;
  };

  RefreshToken.revokeAllForUser = async (userId) => {
    revokedUsers.push(userId);
  };

  try {
    // 1. Weak password or mismatch returns 400
    const weakRes = await fetch(`${baseUrl}/auth/reset-password/${validToken}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        password: "short",
        passwordConfirm: "short",
      }),
    });
    assert.equal(weakRes.status, 400);

    const mismatchRes = await fetch(
      `${baseUrl}/auth/reset-password/${validToken}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: "NewPassword123!",
          passwordConfirm: "Different123!",
        }),
      },
    );
    assert.equal(mismatchRes.status, 400);

    // 2. Expired or unknown token returns generic 400 (never 401)
    const expiredRes = await fetch(
      `${baseUrl}/auth/reset-password/${expiredToken}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: "NewPassword123!",
          passwordConfirm: "NewPassword123!",
        }),
      },
    );
    assert.equal(expiredRes.status, 400);

    const badJwtRes = await fetch(`${baseUrl}/auth/reset-password/not-a-jwt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        password: "NewPassword123!",
        passwordConfirm: "NewPassword123!",
      }),
    });
    assert.equal(badJwtRes.status, 400);

    // 3. Valid token succeeds, hashes password, revokes all sessions, returns NO tokens/cookies
    const okRes = await fetch(`${baseUrl}/auth/reset-password/${validToken}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        password: "NewPassword123!",
        passwordConfirm: "NewPassword123!",
      }),
    });
    assert.equal(okRes.status, 200);
    const okBody = await okRes.json();
    assert.equal(okBody.success, true);
    assert.equal(okBody.accessToken, undefined);
    assert.equal(okBody.refreshToken, undefined);
    assert.equal(okBody.data, undefined);
    assert.equal(okRes.headers.getSetCookie().length, 0);
    assert.ok(await bcrypt.compare("NewPassword123!", storedHashUpdated));
    assert.deepEqual(revokedUsers, ["user-reset-1"]);

    // 4. Single-use: reusing the same valid token returns 400
    const replayRes = await fetch(
      `${baseUrl}/auth/reset-password/${validToken}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: "AnotherPassword123!",
          passwordConfirm: "AnotherPassword123!",
        }),
      },
    );
    assert.equal(replayRes.status, 400);

    // 5. Rate limiter kicks in with 429 after exceeding authLimiter (10 requests)
    let hit429 = false;
    for (let i = 0; i < 8; i++) {
      const r = await fetch(`${baseUrl}/auth/reset-password/${validToken}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: "AnotherPassword123!",
          passwordConfirm: "AnotherPassword123!",
        }),
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, "Expected authLimiter 429 on /reset-password");
  } finally {
    User.findByValidResetToken = origFindByValid;
    User.updatePassword = origUpdatePassword;
    RefreshToken.revokeAllForUser = origRevokeAll;
  }
});
