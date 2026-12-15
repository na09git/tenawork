const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

const mockClient = {
  query: async () => ({ rows: [] }),
  release: () => {},
};

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async () => ({ rows: [] }),
    pool: {
      connect: async () => mockClient,
    },
  },
};

const User = require("../src/repositories/user.repository");
const RefreshToken = require("../src/repositories/refreshToken.repository");
const AuditLog = require("../src/repositories/auditLog.repository");
const Notification = require("../src/repositories/notification.repository");
const Impersonation = require("../src/repositories/impersonation.repository");
const app = require("../src/app");

const makeAccessToken = (id, role = "ADMIN") =>
  jwt.sign({ id, email: `${id}@tenawork.et`, role }, process.env.JWT_SECRET, {
    expiresIn: "15m",
  });

const makeRefreshToken = (id, role = "EMPLOYEE", jti = "jti-1", familyId = "fam-1") =>
  jwt.sign(
    { id, email: `${id}@tenawork.et`, role, jti, familyId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: "7d" },
  );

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

test("Phase 3 permissions: non-admin and roles without users:suspend or impersonation:start get 403", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origInsertAudit = AuditLog.insertAuditLog;

  User.findAuthStatusById = async () => ({ id: "any", is_suspended: false });
  AuditLog.insertAuditLog = async (entry) => ({ id: "aud-1", ...entry });

  try {
    // Non-admin blocked
    const empRes = await fetch(`${baseUrl}/admin/users`, {
      headers: { Authorization: `Bearer ${makeAccessToken("emp-1", "EMPLOYEE")}` },
    });
    assert.equal(empRes.status, 403);

    // credentialing_reviewer lacks users:read, users:suspend, and impersonation:start
    User.findAdminAuthById = async () => ({
      id: "rev-1",
      email: "rev@tenawork.et",
      role: "ADMIN",
      admin_role: "credentialing_reviewer",
    });
    const revSuspend = await fetch(`${baseUrl}/admin/users/emp-1/suspend`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeAccessToken("rev-1", "ADMIN")}`,
      },
      body: JSON.stringify({ reason: "Policy check" }),
    });
    assert.equal(revSuspend.status, 403);

    const revPreview = await fetch(`${baseUrl}/admin/impersonation/start`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeAccessToken("rev-1", "ADMIN")}`,
      },
      body: JSON.stringify({ targetUserId: "emp-1", reason: "Support ticket" }),
    });
    assert.equal(revPreview.status, 403);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    AuditLog.insertAuditLog = origInsertAudit;
  }
});

test("Suspend/reactivate validates reason (400), state conflicts (409), revokes tokens, and writes audit + notification", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origLockUser = User.lockUserById;
  const origSetSuspension = User.setUserSuspensionState;
  const origRevokeAll = RefreshToken.revokeAllForUser;
  const origInsertAudit = AuditLog.insertAuditLog;
  const origNotif = Notification.createNotification;

  const audits = [];
  const notifs = [];
  let revokedFor = null;
  const targetUser = {
    id: "emp-1",
    email: "nurse@tenawork.et",
    full_name: "Abebe Kebede",
    role: "EMPLOYEE",
    is_suspended: false,
    suspended_at: null,
    suspended_reason: null,
  };

  User.findAuthStatusById = async () => ({ id: "sup-1", is_suspended: false });
  User.findAdminAuthById = async () => ({
    id: "sup-1",
    email: "support@tenawork.et",
    role: "ADMIN",
    admin_role: "support",
  });
  User.lockUserById = async (id) => (id === "emp-1" ? { ...targetUser } : null);
  User.setUserSuspensionState = async (_id, { isSuspended, reason, adminUserId }) => {
    targetUser.is_suspended = isSuspended;
    targetUser.suspended_at = isSuspended ? new Date().toISOString() : null;
    targetUser.suspended_reason = isSuspended ? reason : null;
    targetUser.suspended_by_admin_id = isSuspended ? adminUserId : null;
    return { ...targetUser };
  };
  RefreshToken.revokeAllForUser = async (uid) => {
    revokedFor = uid;
  };
  AuditLog.insertAuditLog = async (entry) => {
    audits.push(entry);
    return { id: `aud-${audits.length}`, ...entry };
  };
  Notification.createNotification = async (entry) => {
    notifs.push(entry);
    return { id: `n-${notifs.length}`, ...entry };
  };

  try {
    const token = makeAccessToken("sup-1", "ADMIN");

    // Missing reason -> 400
    const noReasonRes = await fetch(`${baseUrl}/admin/users/emp-1/suspend`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason: "   " }),
    });
    assert.equal(noReasonRes.status, 400);

    // Reactivate while active -> 409
    const reactivateActiveRes = await fetch(`${baseUrl}/admin/users/emp-1/reactivate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason: "Not suspended yet" }),
    });
    assert.equal(reactivateActiveRes.status, 409);

    // Suspend succeeds -> 200, revokes refresh tokens, writes audit & notification
    const suspendRes = await fetch(`${baseUrl}/admin/users/emp-1/suspend`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason: "Duplicate fraudulent license" }),
    });
    assert.equal(suspendRes.status, 200);
    assert.equal(revokedFor, "emp-1");
    assert.equal(audits.at(-1).action, "user.suspended");
    assert.equal(audits.at(-1).reason, "Duplicate fraudulent license");
    assert.equal(notifs.at(-1).type, "account_suspended");
    assert.ok(!notifs.at(-1).message.includes("Duplicate fraudulent license"));

    // Suspend already suspended -> 409
    const doubleSuspendRes = await fetch(`${baseUrl}/admin/users/emp-1/suspend`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason: "Again" }),
    });
    assert.equal(doubleSuspendRes.status, 409);

    // Reactivate succeeds -> 200 & logs user.reactivated
    const reactivateRes = await fetch(`${baseUrl}/admin/users/emp-1/reactivate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason: "Verified correction submitted" }),
    });
    assert.equal(reactivateRes.status, 200);
    assert.equal(audits.at(-1).action, "user.reactivated");
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    User.lockUserById = origLockUser;
    User.setUserSuspensionState = origSetSuspension;
    RefreshToken.revokeAllForUser = origRevokeAll;
    AuditLog.insertAuditLog = origInsertAudit;
    Notification.createNotification = origNotif;
  }
});

test("Suspended user is blocked at login, refresh, and existing active access token without leaking reason", async () => {
  const origFindByEmail = User.findByEmail;
  const origFindById = User.findById;
  const origFindAuthStatus = User.findAuthStatusById;

  const pwHash = await bcrypt.hash("StrongPass123", 4);
  const suspendedUser = {
    id: "emp-susp",
    email: "blocked@tenawork.et",
    full_name: "Blocked User",
    role: "EMPLOYEE",
    password: pwHash,
    is_suspended: true,
    suspended_reason: "SECRET INTERNAL COMPLIANCE REASON",
  };

  User.findByEmail = async () => ({ ...suspendedUser });
  User.findById = async () => ({ ...suspendedUser });
  User.findAuthStatusById = async () => ({ id: "emp-susp", is_suspended: true });

  try {
    // 1. Login blocked with 403 and reason hidden
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "blocked@tenawork.et", password: "StrongPass123" }),
    });
    assert.equal(loginRes.status, 403);
    const loginJson = await loginRes.json();
    assert.match(loginJson.message, /suspended/i);
    assert.ok(!JSON.stringify(loginJson).includes("SECRET INTERNAL COMPLIANCE REASON"));

    // 2. Refresh blocked with 403 and reason hidden
    const refreshTok = makeRefreshToken("emp-susp", "EMPLOYEE");
    const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "tenawork-web",
        Origin: "http://localhost:5173",
        Cookie: `tenawork_refresh=${refreshTok}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(refreshRes.status, 403);
    const refreshJson = await refreshRes.json();
    assert.match(refreshJson.message, /suspended/i);
    assert.ok(!JSON.stringify(refreshJson).includes("SECRET INTERNAL COMPLIANCE REASON"));

    // 3. Active 15-min accessToken blocked immediately by requireAuth live check
    const activeAccess = makeAccessToken("emp-susp", "EMPLOYEE");
    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${activeAccess}` },
    });
    assert.equal(meRes.status, 403);
  } finally {
    User.findByEmail = origFindByEmail;
    User.findById = origFindById;
    User.findAuthStatusById = origFindAuthStatus;
  }
});

test("Support Preview isolates sessions per admin, returns 410 on expiry, audits views, and strips forbidden fields", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origFindById = User.findById;
  const origInsertAudit = AuditLog.insertAuditLog;
  const origCreateSession = Impersonation.createSession;
  const origFindSession = Impersonation.findSessionById;
  const origEndSession = Impersonation.endSession;
  const origBuildPreview = Impersonation.buildCuratedSupportPreview;

  const audits = [];
  let sessionRecord = null;

  User.findAuthStatusById = async (id) => ({ id, is_suspended: false });
  User.findAdminAuthById = async (id) => ({
    id,
    email: `${id}@tenawork.et`,
    role: "ADMIN",
    admin_role: "support",
  });
  User.findById = async (id) => ({
    id,
    email: "clinician@tenawork.et",
    full_name: "Dr. Martha",
    role: "EMPLOYEE",
  });
  AuditLog.insertAuditLog = async (entry) => {
    audits.push(entry);
    return { id: `aud-${audits.length}`, ...entry };
  };
  Impersonation.createSession = async ({ adminUserId, targetUserId, targetRole, reason }) => {
    sessionRecord = {
      id: "sess-1",
      admin_user_id: adminUserId,
      target_user_id: targetUserId,
      target_role: targetRole,
      mode: "read_only",
      reason,
      started_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      ended_at: null,
    };
    return sessionRecord;
  };
  Impersonation.findSessionById = async (sid) => (sid === "sess-1" ? sessionRecord : null);
  Impersonation.endSession = async (_sid, { endedReason }) => {
    sessionRecord.ended_at = new Date().toISOString();
    sessionRecord.ended_reason = endedReason;
    return sessionRecord;
  };
  Impersonation.buildCuratedSupportPreview = async ({ section }) =>
    Impersonation.stripForbiddenPreviewFields({
      section,
      targetUser: {
        id: "emp-1",
        fullName: "Dr. Martha",
        email: "clinician@tenawork.et",
        role: "EMPLOYEE",
        password_hash: "MUST_BE_STRIPPED",
        license_number: "EFDA-SECRET-99",
      },
      conversationCount: 3,
      messages: [{ content: "PRIVATE DM MUST BE STRIPPED" }],
      data: {
        verificationStatus: "approved",
        license_document_url: "/uploads/verifications/secret.pdf",
      },
    });

  try {
    const admin1Token = makeAccessToken("sup-1", "ADMIN");
    const admin2Token = makeAccessToken("sup-2", "ADMIN");

    // Start preview -> 201 & impersonation.started audit
    const startRes = await fetch(`${baseUrl}/admin/impersonation/start`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${admin1Token}`,
      },
      body: JSON.stringify({ targetUserId: "emp-1", reason: "Troubleshoot application list" }),
    });
    assert.equal(startRes.status, 201);
    assert.equal(audits.at(-1).action, "impersonation.started");

    // Wrong admin denied -> 403
    const wrongAdminRes = await fetch(
      `${baseUrl}/admin/impersonation/sess-1/preview?section=verification`,
      { headers: { Authorization: `Bearer ${admin2Token}` } },
    );
    assert.equal(wrongAdminRes.status, 403);

    // Owner admin fetches section -> 200, logs page_viewed, forbidden keys stripped
    const okPreviewRes = await fetch(
      `${baseUrl}/admin/impersonation/sess-1/preview?section=verification`,
      { headers: { Authorization: `Bearer ${admin1Token}` } },
    );
    assert.equal(okPreviewRes.status, 200);
    const previewJson = await okPreviewRes.json();
    const rawStr = JSON.stringify(previewJson);
    assert.ok(!rawStr.includes("MUST_BE_STRIPPED"));
    assert.ok(!rawStr.includes("EFDA-SECRET-99"));
    assert.ok(!rawStr.includes("/uploads/verifications/secret.pdf"));
    assert.ok(!rawStr.includes("PRIVATE DM"));
    assert.equal(previewJson.data.conversationCount, 3);
    assert.equal(audits.at(-1).action, "impersonation.page_viewed");
    assert.equal(audits.at(-1).afterValue.section, "verification");

    // Expired session -> 410 Gone
    sessionRecord.expires_at = new Date(Date.now() - 1000).toISOString();
    const expiredRes = await fetch(
      `${baseUrl}/admin/impersonation/sess-1/preview?section=overview`,
      { headers: { Authorization: `Bearer ${admin1Token}` } },
    );
    assert.equal(expiredRes.status, 410);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    User.findById = origFindById;
    AuditLog.insertAuditLog = origInsertAudit;
    Impersonation.createSession = origCreateSession;
    Impersonation.findSessionById = origFindSession;
    Impersonation.endSession = origEndSession;
    Impersonation.buildCuratedSupportPreview = origBuildPreview;
  }
});
