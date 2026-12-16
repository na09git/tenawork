const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

let mockQueryHandler = async () => ({ rows: [] });

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async (sql, params) => mockQueryHandler(String(sql), params),
    pool: {
      connect: async () => ({
        query: async (sql, params) => mockQueryHandler(String(sql), params),
        release() {},
      }),
    },
  },
};

const AdminOverview = require("../src/repositories/adminOverview.repository");
const User = require("../src/repositories/user.repository");
const app = require("../src/app");

const makeToken = (id, role = "ADMIN") =>
  jwt.sign({ id, email: `${id}@tenawork.et`, role }, process.env.JWT_SECRET, {
    expiresIn: "15m",
  });

let server;
let baseUrl;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});

test.after(async () => {
  AdminOverview.invalidateOverviewCache();
  await new Promise((resolve) => server.close(resolve));
});

test("GET /admin/overview enforces role gating and omits unauthorized section keys", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origQuery = mockQueryHandler;

  const roleMap = {
    "emp-1": { id: "emp-1", role: "EMPLOYEE", admin_role: null, email: "emp@tw.et", is_suspended: false },
    "rev-1": { id: "rev-1", role: "ADMIN", admin_role: "credentialing_reviewer", email: "rev@tw.et", is_suspended: false },
    "sup-1": { id: "sup-1", role: "ADMIN", admin_role: "support", email: "sup@tw.et", is_suspended: false },
    "aig-1": { id: "aig-1", role: "ADMIN", admin_role: "ai_governance", email: "ai@tw.et", is_suspended: false },
    "sa-1": { id: "sa-1", role: "ADMIN", admin_role: "super_admin", email: "sa@tw.et", is_suspended: false },
  };

  try {
    AdminOverview.invalidateOverviewCache();
    User.findAuthStatusById = async (id) => roleMap[id] || null;
    User.findAdminAuthById = async (id) => roleMap[id] || null;
    mockQueryHandler = async () => ({ rows: [] });

    // Non-admin -> 403
    const nonAdminRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYEE")}` },
    });
    assert.equal(nonAdminRes.status, 403);

    // credentialing_reviewer -> ONLY ['verifications']
    const revRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${makeToken("rev-1")}` },
    });
    assert.equal(revRes.status, 200);
    const revBody = (await revRes.json()).data;
    assert.deepEqual(Object.keys(revBody.sections).sort(), ["verifications"]);

    // support -> ONLY ['marketplace', 'users'] (no ai, taxonomy, audit, verifications)
    const supRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${makeToken("sup-1")}` },
    });
    assert.equal(supRes.status, 200);
    const supBody = (await supRes.json()).data;
    assert.deepEqual(Object.keys(supBody.sections).sort(), ["marketplace", "users"]);
    assert.equal(Object.prototype.hasOwnProperty.call(supBody.sections, "ai"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(supBody.sections, "taxonomy"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(supBody.sections, "audit"), false);

    // ai_governance -> ONLY ['ai']
    const aigRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${makeToken("aig-1")}` },
    });
    assert.equal(aigRes.status, 200);
    const aigBody = (await aigRes.json()).data;
    assert.deepEqual(Object.keys(aigBody.sections).sort(), ["ai"]);

    // super_admin -> ALL 6 sections
    const saRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${makeToken("sa-1")}` },
    });
    assert.equal(saRes.status, 200);
    const saBody = (await saRes.json()).data;
    assert.deepEqual(Object.keys(saBody.sections).sort(), [
      "ai",
      "audit",
      "marketplace",
      "taxonomy",
      "users",
      "verifications",
    ]);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    mockQueryHandler = origQuery;
    AdminOverview.invalidateOverviewCache();
  }
});

test("Empty database returns nulls for 0 denominators, excludes suspended accounts in SQL, isolates section errors, and scrubs PII", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origQuery = mockQueryHandler;
  const seenSql = [];

  try {
    AdminOverview.invalidateOverviewCache();
    User.findAuthStatusById = async () => ({
      id: "sa-1",
      role: "ADMIN",
      admin_role: "super_admin",
      email: "sa@tw.et",
      is_suspended: false,
    });
    User.findAdminAuthById = async () => ({
      id: "sa-1",
      role: "ADMIN",
      admin_role: "super_admin",
      email: "sa@tw.et",
      is_suspended: false,
    });

    // Empty database check
    mockQueryHandler = async (sql) => {
      seenSql.push(sql);
      return { rows: [] };
    };
    const emptyRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${makeToken("sa-1")}` },
    });
    assert.equal(emptyRes.status, 200);
    const emptyData = (await emptyRes.json()).data;
    assert.equal(emptyData.sections.verifications.medianTimeToVerifyHours, null);
    assert.equal(emptyData.sections.marketplace.fillRateAllTime.percentage, null);
    assert.equal(emptyData.sections.marketplace.fillRateLast30Days.percentage, null);
    assert.equal(emptyData.sections.marketplace.shortlistRateAllTime.percentage, null);
    assert.equal(emptyData.sections.marketplace.shortlistRateLast30Days.percentage, null);
    assert.equal(emptyData.sections.ai.publishedConfig, null);
    assert.equal(emptyData.sections.ai.latestSimulation, null);

    // Suspended exclusion is present in SQL queries for jobs and applications
    const marketplaceSql = seenSql.filter((s) => s.includes("FROM jobs j") || s.includes("FROM applications a"));
    assert.ok(marketplaceSql.every((s) => s.includes("is_suspended")));

    // Partial failure: failing taxonomy query does NOT crash other sections, and error is not cached
    AdminOverview.invalidateOverviewCache();
    let failTaxonomy = true;
    mockQueryHandler = async (sql) => {
      if (sql.includes("FROM taxonomy_terms") && failTaxonomy) {
        throw new Error("Simulated taxonomy table glitch");
      }
      if (sql.includes("FROM audit_logs")) {
        return {
          rows: [
            {
              id: "aud-1",
              actor_id: "admin-1",
              actor_role: "ADMIN",
              admin_role: "super_admin",
              action: "verification.approved",
              target_type: "employee_profile",
              target_id: "prof-1",
              before_value: {
                full_name: "Abebe Bikila",
                email: "abebe@tenawork.et",
                license_number: "EFDA-12345",
                license_document_url: "/uploads/verifications/secret.pdf",
              },
              after_value: { verification_status: "approved" },
              reason: "Verified license",
              created_at: new Date().toISOString(),
            },
          ],
        };
      }
      return { rows: [] };
    };

    const partialRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${makeToken("sa-1")}` },
    });
    assert.equal(partialRes.status, 200);
    const partialText = await partialRes.text();
    const partialData = JSON.parse(partialText).data;
    assert.deepEqual(partialData.sections.taxonomy, { error: true });
    assert.equal(partialData.sections.verifications.queueDepth, 0);

    // Ensure no raw email, name, license number, or document path leaks anywhere
    assert.ok(!partialText.includes("abebe@tenawork.et"));
    assert.ok(!partialText.includes("Abebe Bikila"));
    assert.ok(!partialText.includes("EFDA-12345"));
    assert.ok(!partialText.includes("/uploads/verifications/secret.pdf"));

    // Recovery after glitch (because error responses are never cached)
    failTaxonomy = false;
    const recoveredRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${makeToken("sa-1")}` },
    });
    assert.equal(recoveredRes.status, 200);
    const recoveredData = (await recoveredRes.json()).data;
    assert.equal(recoveredData.sections.taxonomy.totalTerms, 0);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    mockQueryHandler = origQuery;
    AdminOverview.invalidateOverviewCache();
  }
});
