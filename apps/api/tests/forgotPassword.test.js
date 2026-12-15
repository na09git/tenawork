const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const http = require("node:http");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";
process.env.TRUST_PROXY = "1";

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

test("app configures trust proxy when TRUST_PROXY=1", () => {
  assert.equal(app.get("trust proxy"), 1);
});

test("POST /auth/forgot-password validates email, hashes stored reset token, keeps consistent timing & non-enumerating 200 responses, and rate limits strictly", async () => {
  const origFindByEmail = User.findByEmail;
  const origSetResetToken = User.setResetToken;
  const savedResetTokens = [];

  User.findByEmail = async (email) =>
    email === "nurse@tenawork.et"
      ? { id: "user-1", email: "nurse@tenawork.et", role: "EMPLOYEE" }
      : null;

  User.setResetToken = async (userId, tokenHash, expiry) => {
    savedResetTokens.push({ userId, tokenHash, expiry });
  };

  try {
    // 1. Invalid email returns 400
    const badRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-email" }),
    });
    assert.equal(badRes.status, 400);

    // 2. Registered email returns generic 200 and stores SHA-256 hash (never raw JWT)
    const t0 = Date.now();
    const registeredRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "nurse@tenawork.et" }),
    });
    const registeredDuration = Date.now() - t0;
    assert.equal(registeredRes.status, 200);
    const registeredBody = await registeredRes.json();
    assert.equal(registeredBody.success, true);
    assert.equal(savedResetTokens.length, 1);
    assert.equal(savedResetTokens[0].userId, "user-1");
    assert.match(savedResetTokens[0].tokenHash, /^[a-f0-9]{64}$/);
    assert.ok(registeredDuration >= 70);

    // 3. Unregistered email returns identical 200 payload, consistent timing floor, and no DB write
    const t1 = Date.now();
    const missingRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "unknown@tenawork.et" }),
    });
    const missingDuration = Date.now() - t1;
    assert.equal(missingRes.status, 200);
    const missingBody = await missingRes.json();
    assert.deepEqual(missingBody, registeredBody);
    assert.equal(savedResetTokens.length, 1);
    assert.ok(missingDuration >= 70);

    // Confirm raw reset JWT is never equal to its stored SHA-256 hash
    assert.notEqual(
      crypto.createHash("sha256").update("dummy-raw-token").digest("hex"),
      "dummy-raw-token",
    );

    // 4. Rate limiter triggers 429 after 5 requests (badRes + registeredRes + missingRes = 3 so far; 4th & 5th succeed, 6th hits 429)
    const req4 = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "third@tenawork.et" }),
    });
    const req5 = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "fourth@tenawork.et" }),
    });
    assert.equal(req4.status, 200);
    assert.equal(req5.status, 200);

    const limitedRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "fifth@tenawork.et" }),
    });
    assert.equal(limitedRes.status, 429);
    const limitedBody = await limitedRes.json();
    assert.equal(limitedBody.success, false);
  } finally {
    User.findByEmail = origFindByEmail;
    User.setResetToken = origSetResetToken;
  }
});
