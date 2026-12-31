const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";
process.env.CORS_ORIGINS = "http://localhost:5173";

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
const {
  getRefreshCookieOptions,
  generateAccessToken,
  generateRefreshToken,
} = require("../src/utils/generateTokens");
const app = require("../src/app");

let server;
let baseUrl;

function extractCookiePair(setCookieHeader, cookieName) {
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const raw = list.find((c) => c.startsWith(`${cookieName}=`));
  if (!raw) return null;
  const pair = raw.split(";")[0];
  return { raw, pair, value: pair.slice(cookieName.length + 1) };
}

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("Cookie option helper applies Path, HttpOnly, SameSite, Secure, and Domain env overrides", () => {
  const origProd = process.env.NODE_ENV;
  const origSameSite = process.env.AUTH_COOKIE_SAME_SITE;
  const origDomain = process.env.AUTH_COOKIE_DOMAIN;

  try {
    process.env.NODE_ENV = "development";
    delete process.env.AUTH_COOKIE_SAME_SITE;
    delete process.env.AUTH_COOKIE_DOMAIN;
    const devOpts = getRefreshCookieOptions();
    assert.equal(devOpts.httpOnly, true);
    assert.equal(devOpts.sameSite, "lax");
    assert.equal(devOpts.secure, false);
    assert.equal(devOpts.path, "/api/v1/auth");
    assert.equal(devOpts.maxAge, 7 * 24 * 60 * 60 * 1000);
    assert.equal(devOpts.domain, undefined);

    process.env.NODE_ENV = "production";
    process.env.AUTH_COOKIE_SAME_SITE = "none";
    process.env.AUTH_COOKIE_DOMAIN = ".tenawork.et";
    const prodOpts = getRefreshCookieOptions();
    assert.equal(prodOpts.httpOnly, true);
    assert.equal(prodOpts.sameSite, "none");
    assert.equal(prodOpts.secure, true);
    assert.equal(prodOpts.domain, ".tenawork.et");
  } finally {
    process.env.NODE_ENV = origProd;
    if (origSameSite === undefined) delete process.env.AUTH_COOKIE_SAME_SITE;
    else process.env.AUTH_COOKIE_SAME_SITE = origSameSite;
    if (origDomain === undefined) delete process.env.AUTH_COOKIE_DOMAIN;
    else process.env.AUTH_COOKIE_DOMAIN = origDomain;
  }
});

test("Login sets httpOnly refresh cookie only (no JSON refreshToken), enforces Bearer-only auth, CSRF & Origin allowlist, and resilient logout", async () => {
  const origFindByEmail = User.findByEmail;
  const origFindById = User.findById;
  const origFindAuthStatusById = User.findAuthStatusById;
  const origPurge = RefreshToken.purgeExpiredOrStale;
  const origCreateToken = RefreshToken.createToken;
  const origConsumeOrRotate = RefreshToken.consumeOrRotate;
  const origRevokeByToken = RefreshToken.revokeFamilyByToken;
  const origNodeEnv = process.env.NODE_ENV;

  const passwordHash = await bcrypt.hash("Password123!", 4);
  const storedRecords = new Map();

  User.findByEmail = async (email) =>
    email === "hardened@tenawork.et"
      ? {
          id: "u-hard-1",
          email,
          full_name: "Dr. Abebe",
          role: "EMPLOYEE",
          password: passwordHash,
        }
      : null;

  User.findById = async (id) =>
    id === "u-hard-1"
      ? {
          id: "u-hard-1",
          email: "hardened@tenawork.et",
          full_name: "Dr. Abebe",
          role: "EMPLOYEE",
        }
      : null;
  User.findAuthStatusById = async (id) =>
    id === "u-hard-1" ? { id, is_suspended: false } : null;

  RefreshToken.purgeExpiredOrStale = async () => {};
  RefreshToken.createToken = async (record) => {
    storedRecords.set(record.id, {
      ...record,
      token_hash: RefreshToken.hashToken(record.rawToken),
      revoked_at: null,
      replaced_by_id: null,
    });
    return { id: record.id };
  };

  try {
    // 1. Login returns accessToken + user ONLY (no refreshToken in JSON) + httpOnly cookie
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "hardened@tenawork.et",
        password: "Password123!",
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.success, true);
    assert.ok(loginBody.data.accessToken);
    assert.equal(loginBody.data.refreshToken, undefined);
    assert.equal(loginBody.data.user.role, "EMPLOYEE");

    const cookie = extractCookiePair(
      loginRes.headers.getSetCookie(),
      "tenawork_refresh",
    );
    assert.ok(cookie, "tenawork_refresh cookie must be set");
    assert.match(cookie.raw, /HttpOnly/i);
    assert.match(cookie.raw, /Path=\/api\/v1\/auth/i);
    assert.match(cookie.raw, /SameSite=Lax/i);

    // 2. extractToken rejects cookie-only jwt without Authorization: Bearer
    const cookieOnlyMe = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: `jwt=${loginBody.data.accessToken}` },
    });
    assert.equal(cookieOnlyMe.status, 401);

    const bearerMe = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.data.accessToken}` },
    });
    assert.equal(bearerMe.status, 200);

    // 3. CSRF rejection: missing or invalid X-Requested-With on /refresh & /logout -> 403
    const noCsrfRefresh = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        Origin: "http://localhost:5173",
        Cookie: cookie.pair,
      },
    });
    assert.equal(noCsrfRefresh.status, 403);

    const badOriginRefresh = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        Origin: "https://evil.example.com",
        "X-Requested-With": "tenawork-web",
        Cookie: cookie.pair,
      },
    });
    assert.equal(badOriginRefresh.status, 403);

    // 4. Missing Origin header rejected in production (403)
    process.env.NODE_ENV = "production";
    const missingOriginProd = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        "X-Requested-With": "tenawork-web",
        Cookie: cookie.pair,
      },
    });
    assert.equal(missingOriginProd.status, 403);

    const missingOriginLogoutProd = await fetch(`${baseUrl}/auth/logout`, {
      method: "POST",
      headers: {
        "X-Requested-With": "tenawork-web",
        Cookie: cookie.pair,
      },
    });
    assert.equal(missingOriginLogoutProd.status, 403);
    process.env.NODE_ENV = "test";

    // 5. Dev/test accepts Referer fallback when Origin is absent
    RefreshToken.consumeOrRotate = async () => ({
      status: "reuse_detected",
      familyId: "fam-1",
    });
    const reuseRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        Referer: "http://localhost:5173/pro/dashboard",
        "X-Requested-With": "tenawork-web",
        Cookie: cookie.pair,
      },
    });
    assert.equal(reuseRes.status, 401);
    const clearedOnReuse = extractCookiePair(
      reuseRes.headers.getSetCookie(),
      "tenawork_refresh",
    );
    assert.ok(clearedOnReuse);
    assert.equal(clearedOnReuse.value, "");

    // 6. Logout clears cookies cleanly even if DB revocation throws
    RefreshToken.revokeFamilyByToken = async () => {
      throw new Error("DB temporary failure");
    };
    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: "POST",
      headers: {
        Origin: "http://localhost:5173",
        "X-Requested-With": "tenawork-web",
        Cookie: cookie.pair,
      },
    });
    assert.equal(logoutRes.status, 200);
    const clearedOnLogout = extractCookiePair(
      logoutRes.headers.getSetCookie(),
      "tenawork_refresh",
    );
    assert.ok(clearedOnLogout);
    assert.equal(clearedOnLogout.value, "");
  } finally {
    process.env.NODE_ENV = origNodeEnv;
    User.findByEmail = origFindByEmail;
    User.findById = origFindById;
    User.findAuthStatusById = origFindAuthStatusById;
    RefreshToken.purgeExpiredOrStale = origPurge;
    RefreshToken.createToken = origCreateToken;
    RefreshToken.consumeOrRotate = origConsumeOrRotate;
    RefreshToken.revokeFamilyByToken = origRevokeByToken;
  }
});

test("access and refresh tokens for a deleted user are rejected", async () => {
  const origFindAuthStatusById = User.findAuthStatusById;
  const origFindById = User.findById;
  const origConsumeOrRotate = RefreshToken.consumeOrRotate;
  let rotationAttempted = false;
  const deletedUser = {
    id: "deleted-user",
    email: "deleted@tenawork.et",
    role: "EMPLOYEE",
  };

  User.findAuthStatusById = async () => null;
  User.findById = async () => null;
  RefreshToken.consumeOrRotate = async () => {
    rotationAttempted = true;
    return { status: "rotated", newToken: "unexpected" };
  };

  try {
    const accessToken = generateAccessToken(deletedUser);
    const accessRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(accessRes.status, 401);

    const refreshToken = generateRefreshToken(deletedUser, {
      jti: "deleted-user-refresh-jti",
      familyId: "deleted-user-refresh-family",
    });
    const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        Origin: "http://localhost:5173",
        "X-Requested-With": "tenawork-web",
        Cookie: `tenawork_refresh=${refreshToken}`,
      },
    });
    assert.equal(refreshRes.status, 401);
    assert.equal(rotationAttempted, false);
    assert.match(refreshRes.headers.getSetCookie().join(";"), /tenawork_refresh=;/);
  } finally {
    User.findAuthStatusById = origFindAuthStatusById;
    User.findById = origFindById;
    RefreshToken.consumeOrRotate = origConsumeOrRotate;
  }
});
