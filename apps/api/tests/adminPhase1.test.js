const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

const mockClient = {
  calls: [],
  failAuditInsert: false,
  async query(sql, params) {
    this.calls.push({ sql: String(sql), params });
    if (
      this.failAuditInsert &&
      String(sql).includes("INSERT INTO audit_logs")
    ) {
      throw new Error("Simulated audit log write failure");
    }
    return { rows: [] };
  },
  release() {},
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

const {
  ADMIN_ROLES,
  ROLE_PERMISSIONS,
  getPermissionsForAdminRole,
  hasAdminPermission,
} = require("../src/constants/adminPermissions");
const {
  sanitizeAuditSnapshot,
  recordAdminAudit,
} = require("../src/services/auditService");
const User = require("../src/repositories/user.repository");
const AuditLog = require("../src/repositories/auditLog.repository");
const Verification = require("../src/repositories/verification.repository");
const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

const makeToken = (id, role = "ADMIN") =>
  jwt.sign({ id, email: `${id}@tenawork.et`, role }, process.env.JWT_SECRET);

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

test("Permission map grants overview:read to all roles and ai:publish explicitly to ai_governance and super_admin", () => {
  for (const role of ADMIN_ROLES) {
    assert.equal(
      hasAdminPermission(role, "overview:read"),
      true,
      `${role} must have overview:read`,
    );
  }
  assert.equal(hasAdminPermission("ai_governance", "ai:publish"), true);
  assert.equal(hasAdminPermission("super_admin", "ai:publish"), true);
  assert.equal(hasAdminPermission("credentialing_reviewer", "ai:publish"), false);
  assert.equal(hasAdminPermission("support", "ai:publish"), false);
  assert.equal(hasAdminPermission(null, "overview:read"), false);
  assert.deepEqual(getPermissionsForAdminRole(null), []);
  assert.ok(ROLE_PERMISSIONS.super_admin.includes("roles:manage"));
  assert.ok(ROLE_PERMISSIONS.super_admin.includes("audit:read"));
});

test("sanitizeAuditSnapshot redacts secrets and masks sensitive license/TIN/email fields", () => {
  const cleaned = sanitizeAuditSnapshot({
    email: "doctor@tenawork.et",
    password_hash: "bcrypt-secret",
    refreshToken: "raw-refresh",
    license_number: "EFDA-987654",
    tin_number: "0012345678",
    nested: {
      phone_number: "+251911223344",
      verification_status: "verified",
    },
  });

  assert.equal(cleaned.password_hash, "[REDACTED]");
  assert.equal(cleaned.refreshToken, "[REDACTED]");
  assert.equal(cleaned.email, "d***@tenawork.et");
  assert.equal(cleaned.license_number, "***654");
  assert.equal(cleaned.tin_number, "***678");
  assert.equal(cleaned.nested.phone_number, "***344");
  assert.equal(cleaned.nested.verification_status, "verified");
});

test("recordAdminAudit requires reason for mutations but allows null reason for read/denied events", async () => {
  const origInsert = AuditLog.insertAuditLog;
  const captured = [];
  AuditLog.insertAuditLog = async (entry) => {
    captured.push(entry);
    return { id: "audit-1", ...entry };
  };

  try {
    await assert.rejects(
      () =>
        recordAdminAudit({
          actor: { id: "a1", role: "ADMIN", admin_role: "super_admin" },
          action: "user.suspend",
          targetType: "user",
          targetId: "u1",
          isMutation: true,
        }),
      /A reason is required for this admin action/,
    );

    const readEvent = await recordAdminAudit({
      actor: { id: "a1", role: "ADMIN", admin_role: "credentialing_reviewer" },
      action: "verification.document_viewed",
      targetType: "employee_profile",
      targetId: "p1",
      isMutation: false,
    });
    assert.equal(readEvent.reason, null);
    assert.equal(captured.length, 1);
  } finally {
    AuditLog.insertAuditLog = origInsert;
  }
});

test("Admin middleware fails closed on NULL admin_role and writes denied access audit event", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origInsert = AuditLog.insertAuditLog;
  const deniedAudits = [];

  User.findAdminAuthById = async (id) => ({
    id,
    email: "newadmin@tenawork.et",
    full_name: "New Admin",
    role: "ADMIN",
    admin_role: null,
  });
  AuditLog.insertAuditLog = async (entry) => {
    deniedAudits.push(entry);
    return { id: "audit-denied", ...entry };
  };

  try {
    const token = makeToken("admin-null", "ADMIN");

    const meRes = await fetch(`${baseUrl}/admin/me/permissions`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.data.admin_role, null);
    assert.deepEqual(meJson.data.permissions, []);

    const auditRes = await fetch(`${baseUrl}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(auditRes.status, 403);
    assert.equal(deniedAudits.length, 1);
    assert.equal(deniedAudits[0].action, "admin.access_denied");
    assert.equal(deniedAudits[0].reason, null);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    AuditLog.insertAuditLog = origInsert;
  }
});

test("Client cannot write audit logs directly and role permissions filter /admin/audit-logs", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origInsert = AuditLog.insertAuditLog;
  const origListLogs = AuditLog.listAuditLogs;

  const logged = [];
  AuditLog.insertAuditLog = async (entry) => {
    logged.push(entry);
    return { id: "audit-x", ...entry };
  };
  AuditLog.listAuditLogs = async () => ({
    logs: [],
    pagination: { page: 1, limit: 25, total: 0, pages: 1 },
  });

  try {
    const postAttempt = await fetch(`${baseUrl}/admin/audit-logs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("super-1", "ADMIN")}`,
      },
      body: JSON.stringify({ action: "forged" }),
    });
    assert.equal(postAttempt.status, 404);

    User.findAdminAuthById = async () => ({
      id: "rev-1",
      email: "rev@tenawork.et",
      role: "ADMIN",
      admin_role: "credentialing_reviewer",
    });
    const revAuditRes = await fetch(`${baseUrl}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${makeToken("rev-1", "ADMIN")}` },
    });
    assert.equal(revAuditRes.status, 403);
    assert.equal(logged.at(-1).action, "admin.access_denied");

    User.findAdminAuthById = async () => ({
      id: "super-1",
      email: "super@tenawork.et",
      role: "ADMIN",
      admin_role: "super_admin",
    });
    const superAuditRes = await fetch(`${baseUrl}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${makeToken("super-1", "ADMIN")}` },
    });
    assert.equal(superAuditRes.status, 200);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    AuditLog.insertAuditLog = origInsert;
    AuditLog.listAuditLogs = origListLogs;
  }
});

test("Role management blocks self-change, prevents leaving zero super_admins, and rolls back on audit failure", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origLockAdmins = User.lockAdminUsers;
  const origUpdateRole = User.updateAdminRole;
  const origInsert = AuditLog.insertAuditLog;

  User.findAdminAuthById = async () => ({
    id: "super-1",
    email: "super1@tenawork.et",
    role: "ADMIN",
    admin_role: "super_admin",
  });

  let dbAdmins = [
    {
      id: "super-1",
      email: "super1@tenawork.et",
      full_name: "Super One",
      role: "ADMIN",
      admin_role: "super_admin",
    },
    {
      id: "super-2",
      email: "super2@tenawork.et",
      full_name: "Super Two",
      role: "ADMIN",
      admin_role: "super_admin",
    },
  ];

  User.lockAdminUsers = async () => dbAdmins.map((u) => ({ ...u }));
  User.updateAdminRole = async (id, nextRole) => {
    const target = dbAdmins.find((u) => u.id === id);
    return { ...target, admin_role: nextRole };
  };

  try {
    const token = makeToken("super-1", "ADMIN");

    // Self-role change blocked
    const selfRes = await fetch(`${baseUrl}/admin/roles/super-1`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        adminRole: "support",
        reason: "Testing self change",
      }),
    });
    assert.equal(selfRes.status, 403);

    // Reason required
    const noReasonRes = await fetch(`${baseUrl}/admin/roles/super-2`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ adminRole: "support", reason: "   " }),
    });
    assert.equal(noReasonRes.status, 400);

    // Audit failure rolls back transaction
    AuditLog.insertAuditLog = async () => {
      throw new Error("Audit insert failed");
    };
    mockClient.calls = [];
    const failAuditRes = await fetch(`${baseUrl}/admin/roles/super-2`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        adminRole: "support",
        reason: "Rotate support duties",
      }),
    });
    assert.equal(failAuditRes.status, 500);
    assert.ok(
      mockClient.calls.some((c) => c.sql === "ROLLBACK"),
      "Expected ROLLBACK when audit log insert fails",
    );

    // Leaving zero super admins rejected
    dbAdmins = [
      {
        id: "super-1",
        email: "super1@tenawork.et",
        role: "ADMIN",
        admin_role: "support",
      },
      {
        id: "super-2",
        email: "super2@tenawork.et",
        role: "ADMIN",
        admin_role: "super_admin",
      },
    ];
    AuditLog.insertAuditLog = async (entry) => ({ id: "a1", ...entry });
    const zeroSuperRes = await fetch(`${baseUrl}/admin/roles/super-2`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        adminRole: "credentialing_reviewer",
        reason: "Demote last super admin",
      }),
    });
    assert.equal(zeroSuperRes.status, 400);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.lockAdminUsers = origLockAdmins;
    User.updateAdminRole = origUpdateRole;
    AuditLog.insertAuditLog = origInsert;
  }
});

test("Legacy approve writes default audit reason and reject requires notes in same transaction", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindProfile = Verification.findProfileByRoleAndId;
  const origReview = Verification.reviewProfileVerification;
  const origInsert = AuditLog.insertAuditLog;

  User.findAdminAuthById = async () => ({
    id: "rev-1",
    email: "rev@tenawork.et",
    role: "ADMIN",
    admin_role: "credentialing_reviewer",
  });
  Verification.findProfileByRoleAndId = async () => ({
    id: "prof-1",
    user_id: "emp-1",
    verification_status: "pending",
    license_number: "EFDA-778899",
    verification_notes: null,
  });
  Verification.reviewProfileVerification = async ({ role: _r, profileId: id, action, notes }) => {
    const previous = {
      id,
      user_id: "emp-1",
      verification_status: "in_review",
      license_number: "EFDA-778899",
      verification_notes: null,
    };
    const nextStatus = action === "approve" ? "approved" : "rejected";
    return {
      previous,
      updated: {
        ...previous,
        verification_status: nextStatus,
        verification_notes: notes || null,
      },
      nextStatus,
      reasonCode: null,
      feedbackMessage: notes || null,
    };
  };

  const capturedAudits = [];
  AuditLog.insertAuditLog = async (entry) => {
    capturedAudits.push(entry);
    return { id: "a-rev", ...entry };
  };

  try {
    const token = makeToken("rev-1", "ADMIN");
    const approveRes = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-1`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "approve" }),
      },
    );
    assert.equal(approveRes.status, 200);
    assert.equal(
      capturedAudits[0].reason,
      "No reason provided (legacy flow)",
    );
    assert.equal(capturedAudits[0].beforeValue.license_number, "***899");

    const rejectMissingReason = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-1`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "reject", notes: "" }),
      },
    );
    assert.equal(rejectMissingReason.status, 400);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    Verification.findProfileByRoleAndId = origFindProfile;
    Verification.reviewProfileVerification = origReview;
    AuditLog.insertAuditLog = origInsert;
  }
});
