const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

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

test("POST /auth/forgot-password validates email, returns identical non-enumerating 200 responses, and enforces rate limiting", async () => {
  const origFindByEmail = User.findByEmail;
  const origSetResetToken = User.setResetToken;
  const savedResetTokens = [];

  User.findByEmail = async (email) =>
    email === "nurse@tenawork.et"
      ? { id: "user-1", email: "nurse@tenawork.et", role: "EMPLOYEE" }
      : null;

  User.setResetToken = async (userId, token, expiry) => {
    savedResetTokens.push({ userId, token, expiry });
  };

  try {
    // 1. Invalid email returns 400
    const badRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-email" }),
    });
    assert.equal(badRes.status, 400);

    // 2. Registered email returns generic 200 and stores reset token
    const registeredRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "nurse@tenawork.et" }),
    });
    assert.equal(registeredRes.status, 200);
    const registeredBody = await registeredRes.json();
    assert.equal(registeredBody.success, true);
    assert.equal(savedResetTokens.length, 1);
    assert.equal(savedResetTokens[0].userId, "user-1");

    // 3. Unregistered email returns identical 200 payload (no account enumeration)
    const missingRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "unknown@tenawork.et" }),
    });
    assert.equal(missingRes.status, 200);
    const missingBody = await missingRes.json();
    assert.deepEqual(missingBody, registeredBody);
    assert.equal(savedResetTokens.length, 1);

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
