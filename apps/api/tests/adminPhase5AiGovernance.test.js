const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";
delete process.env.AI_REQUIRE_SECOND_APPROVER;

const txQueries = [];
let mockQueryHandler = async () => ({ rows: [] });
const mockClient = {
  async query(sql, params) {
    txQueries.push(String(sql));
    return mockQueryHandler(String(sql), params);
  },
  release() {},
};

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async (sql, params) => mockQueryHandler(String(sql), params),
    pool: {
      connect: async () => mockClient,
    },
  },
};

const { DEFAULT_WEIGHTS, computeConfigHash } = require("../src/constants/aiGovernance");
const AiConfig = require("../src/repositories/aiConfig.repository");
const User = require("../src/repositories/user.repository");
const AuditLog = require("../src/repositories/auditLog.repository");
const EmployeeProfile = require("../src/repositories/employeeProfile.repository");
const Match = require("../src/repositories/match.repository");
const aiService = require("../src/services/aiClient");
const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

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
  delete process.env.AI_REQUIRE_SECOND_APPROVER;
  await new Promise((resolve) => server.close(resolve));
});

test("AI Governance enforces ai:read, ai:simulate, and ai:publish per admin role", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origInsertAudit = AuditLog.insertAuditLog;
  const origListConfigs = AiConfig.listConfigs;
  const origGetPublished = AiConfig.getPublishedConfigWithFallback;

  const roleMap = {
    "rev-1": { id: "rev-1", role: "ADMIN", admin_role: "credentialing_reviewer", email: "rev@tw.et", is_suspended: false },
    "sup-1": { id: "sup-1", role: "ADMIN", admin_role: "support", email: "sup@tw.et", is_suspended: false },
    "aig-1": { id: "aig-1", role: "ADMIN", admin_role: "ai_governance", email: "ai@tw.et", is_suspended: false },
    "emp-1": { id: "emp-1", role: "EMPLOYEE", admin_role: null, email: "emp@tw.et", is_suspended: false },
  };

  try {
    User.findAuthStatusById = async (id) => roleMap[id] || null;
    User.findAdminAuthById = async (id) => roleMap[id] || null;
    AuditLog.insertAuditLog = async () => ({ id: "audit-1" });
    AiConfig.listConfigs = async () => ({ configs: [], simulations: [] });
    AiConfig.getPublishedConfigWithFallback = async () => ({
      version_number: 1,
      model_key: "weighted_rule_v1",
      weights: { ...DEFAULT_WEIGHTS },
    });

    // Non-admin gets 403
    const nonAdminRes = await fetch(`${baseUrl}/admin/ai/configs`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYEE")}` },
    });
    assert.equal(nonAdminRes.status, 403);

    // Support and reviewer cannot read AI configs
    for (const id of ["rev-1", "sup-1"]) {
      const res = await fetch(`${baseUrl}/admin/ai/configs`, {
        headers: { Authorization: `Bearer ${makeToken(id)}` },
      });
      assert.equal(res.status, 403);
    }

    // ai_governance can read configs (200)
    const aiReadRes = await fetch(`${baseUrl}/admin/ai/configs`, {
      headers: { Authorization: `Bearer ${makeToken("aig-1")}` },
    });
    assert.equal(aiReadRes.status, 200);
    const aiReadBody = await aiReadRes.json();
    assert.equal(aiReadBody.success, true);
    assert.equal(aiReadBody.data.secondApproverRequired, false);

    // credentialing_reviewer cannot simulate or publish
    const revSimRes = await fetch(`${baseUrl}/admin/ai/configs/cfg-1/simulate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${makeToken("rev-1")}` },
    });
    assert.equal(revSimRes.status, 403);

    const revPubRes = await fetch(`${baseUrl}/admin/ai/configs/cfg-1/publish`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${makeToken("rev-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "Unauthorized attempt" }),
    });
    assert.equal(revPubRes.status, 403);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    AuditLog.insertAuditLog = origInsertAudit;
    AiConfig.listConfigs = origListConfigs;
    AiConfig.getPublishedConfigWithFallback = origGetPublished;
  }
});

test("AI Governance rejects non-100 base total, protected attributes, unknown keys, and out-of-bounds weights with 400", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;

  try {
    User.findAuthStatusById = async () => ({
      id: "aig-1",
      role: "ADMIN",
      admin_role: "ai_governance",
      email: "ai@tw.et",
      is_suspended: false,
    });
    User.findAdminAuthById = async () => ({
      id: "aig-1",
      role: "ADMIN",
      admin_role: "ai_governance",
      email: "ai@tw.et",
      is_suspended: false,
    });

    const sendCreate = async (weights, modelKey = "weighted_rule_v1") =>
      fetch(`${baseUrl}/admin/ai/configs`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${makeToken("aig-1")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Invalid test draft",
          modelKey,
          weights,
          reason: "Testing validation rules",
        }),
      });

    // Base sum != 100 -> 400
    const badTotalRes = await sendCreate({ ...DEFAULT_WEIGHTS, location: 30 });
    assert.equal(badTotalRes.status, 400);

    // Protected attribute -> 400
    const protectedRes = await sendCreate({ ...DEFAULT_WEIGHTS, gender: 5 });
    assert.equal(protectedRes.status, 400);
    const protectedBody = await protectedRes.json();
    assert.match(protectedBody.message, /Protected attribute/i);

    // Unknown key -> 400
    const unknownRes = await sendCreate({ ...DEFAULT_WEIGHTS, arbitrary_key: 5 });
    assert.equal(unknownRes.status, 400);

    // Out-of-bounds weight -> 400 (location max is 45, even if base sums to 100)
    const outOfBoundsRes = await sendCreate({
      ...DEFAULT_WEIGHTS,
      location: 50,
      salary: 0,
      culture: 0,
    });
    assert.equal(outOfBoundsRes.status, 400);

    // Out-of-bounds bonus -> 400 (free_text_bonus max is 15)
    const badBonusRes = await sendCreate({
      ...DEFAULT_WEIGHTS,
      free_text_bonus: 20,
    });
    assert.equal(badBonusRes.status, 400);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
  }
});

test("Editing a simulated config resets status to draft; publish guards status, hash mismatch, stale simulation, second approver, and audit atomicity", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origInsertAudit = AuditLog.insertAuditLog;
  const origQueryHandler = mockQueryHandler;

  const sampleWeights = { ...DEFAULT_WEIGHTS };
  const sampleHash = computeConfigHash({
    modelKey: "weighted_rule_v1",
    weights: sampleWeights,
  });

  let storedRow = {
    id: "cfg-sim-1",
    version_number: 2,
    name: "Q2 Boost",
    status: "simulated",
    model_key: "weighted_rule_v1",
    weights: sampleWeights,
    base_total: 100,
    bonus_weight: 5,
    config_hash: sampleHash,
    simulation_hash: sampleHash,
    last_simulated_at: new Date().toISOString(),
    created_by_admin_id: "creator-1",
    approved_by_admin_id: null,
    approved_at: null,
    reason: "Initial draft",
  };

  try {
    User.findAuthStatusById = async (id) => ({
      id,
      role: "ADMIN",
      admin_role: "ai_governance",
      email: `${id}@tw.et`,
      is_suspended: false,
    });
    User.findAdminAuthById = async (id) => ({
      id,
      role: "ADMIN",
      admin_role: "ai_governance",
      email: `${id}@tw.et`,
      is_suspended: false,
    });
    AuditLog.insertAuditLog = async () => ({ id: "audit-1" });

    // 1. Editing simulated config resets status -> draft and clears simulation_hash
    txQueries.length = 0;
    mockQueryHandler = async (sql, params) => {
      if (sql.includes("FROM ai_engine_configs WHERE id = $1 FOR UPDATE")) {
        return { rows: [{ ...storedRow }] };
      }
      if (sql.includes("UPDATE ai_engine_configs") && sql.includes("status = 'draft'")) {
        storedRow = {
          ...storedRow,
          name: params[0],
          model_key: params[1],
          weights: JSON.parse(params[2]),
          config_hash: params[5],
          status: "draft",
          simulation_hash: null,
          last_simulated_at: null,
          approved_by_admin_id: null,
        };
        return { rows: [{ ...storedRow }] };
      }
      return { rows: [] };
    };

    const editRes = await fetch(`${baseUrl}/admin/ai/configs/cfg-sim-1`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${makeToken("creator-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        weights: { ...DEFAULT_WEIGHTS, location: 30, salary: 15 },
        reason: "Tweaking location weight",
      }),
    });
    assert.equal(editRes.status, 200);
    const editBody = await editRes.json();
    assert.equal(editBody.data.status, "draft");
    assert.equal(editBody.data.simulation_hash, null);

    // 2. Publish on a 'draft' config gets 409
    mockQueryHandler = async (sql) => {
      if (sql.includes("FROM ai_engine_configs") && sql.includes("FOR UPDATE")) {
        return { rows: [{ ...storedRow }] };
      }
      return { rows: [] };
    };
    const draftPubRes = await fetch(`${baseUrl}/admin/ai/configs/cfg-sim-1/publish`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${makeToken("pub-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "Publishing without simulation" }),
    });
    assert.equal(draftPubRes.status, 409);

    // 3. Publish with mismatched simulation_hash gets 409
    storedRow = {
      ...storedRow,
      status: "simulated",
      simulation_hash: "deadbeef".repeat(8),
      last_simulated_at: new Date().toISOString(),
    };
    const mismatchPubRes = await fetch(`${baseUrl}/admin/ai/configs/cfg-sim-1/publish`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${makeToken("pub-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "Hash mismatch publish" }),
    });
    assert.equal(mismatchPubRes.status, 409);

    // 4. Publish with stale simulation (>24h) gets 409
    const currentHash = computeConfigHash({
      modelKey: storedRow.model_key,
      weights: storedRow.weights,
    });
    storedRow = {
      ...storedRow,
      status: "simulated",
      config_hash: currentHash,
      simulation_hash: currentHash,
      last_simulated_at: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
    };
    const stalePubRes = await fetch(`${baseUrl}/admin/ai/configs/cfg-sim-1/publish`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${makeToken("pub-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "Stale simulation publish" }),
    });
    assert.equal(stalePubRes.status, 409);

    // 5. Second-approver feature flag ON: self-approval is rejected (403) and unapproved publish rejected (409)
    process.env.AI_REQUIRE_SECOND_APPROVER = "true";
    storedRow.last_simulated_at = new Date().toISOString();

    const selfApproveRes = await fetch(`${baseUrl}/admin/ai/configs/cfg-sim-1/approve`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${makeToken("creator-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "Self approval attempt" }),
    });
    assert.equal(selfApproveRes.status, 403);

    const unapprovedPubRes = await fetch(`${baseUrl}/admin/ai/configs/cfg-sim-1/publish`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${makeToken("pub-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "Missing second approver" }),
    });
    assert.equal(unapprovedPubRes.status, 409);

    // 6. Concurrent publish conflict (Postgres 23505) rolls back cleanly and returns 409
    delete process.env.AI_REQUIRE_SECOND_APPROVER;
    txQueries.length = 0;
    mockQueryHandler = async (sql) => {
      if (sql.includes("FROM ai_engine_configs") && sql.includes("FOR UPDATE")) {
        return { rows: [{ ...storedRow }] };
      }
      if (sql.includes("SET status = 'published'")) {
        const err = new Error("duplicate key value violates unique constraint uq_ai_engine_single_published");
        err.code = "23505";
        throw err;
      }
      return { rows: [] };
    };
    const concurrentRes = await fetch(`${baseUrl}/admin/ai/configs/cfg-sim-1/publish`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${makeToken("pub-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "Concurrent publish attempt" }),
    });
    assert.equal(concurrentRes.status, 409);
    assert.ok(txQueries.includes("ROLLBACK"));

    // 7. Audit failure rolls back publish transaction cleanly
    txQueries.length = 0;
    mockQueryHandler = async (sql) => {
      if (sql.includes("FROM ai_engine_configs") && sql.includes("FOR UPDATE")) {
        return { rows: [{ ...storedRow }] };
      }
      if (sql.includes("SET status = 'published'")) {
        return { rows: [{ ...storedRow, status: "published" }] };
      }
      return { rows: [] };
    };
    AuditLog.insertAuditLog = async () => {
      throw new Error("Audit insert failed");
    };
    const auditFailRes = await fetch(`${baseUrl}/admin/ai/configs/cfg-sim-1/publish`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${makeToken("pub-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "Publish with failing audit" }),
    });
    assert.equal(auditFailRes.status, 500);
    assert.ok(txQueries.includes("ROLLBACK"));
  } finally {
    delete process.env.AI_REQUIRE_SECOND_APPROVER;
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    AuditLog.insertAuditLog = origInsertAudit;
    mockQueryHandler = origQueryHandler;
  }
});

test("Rollback creates a new monotonic version and debugger omits PII/sensitive fields", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origInsertAudit = AuditLog.insertAuditLog;
  const origQueryHandler = mockQueryHandler;

  const v1Row = {
    id: "11111111-1111-4111-8111-111111111111",
    version_number: 1,
    name: "Baseline Rule Scorer v1",
    status: "archived",
    model_key: "weighted_rule_v1",
    weights: { ...DEFAULT_WEIGHTS },
    base_total: 100,
    bonus_weight: 5,
    config_hash: computeConfigHash({ modelKey: "weighted_rule_v1", weights: DEFAULT_WEIGHTS }),
  };
  const v2Published = {
    id: "22222222-2222-4222-8222-222222222222",
    version_number: 2,
    name: "Strict v2",
    status: "published",
    model_key: "strict_location_v1",
    weights: { ...DEFAULT_WEIGHTS },
    base_total: 100,
    bonus_weight: 5,
    config_hash: computeConfigHash({ modelKey: "strict_location_v1", weights: DEFAULT_WEIGHTS }),
  };

  try {
    User.findAuthStatusById = async () => ({
      id: "aig-1",
      role: "ADMIN",
      admin_role: "ai_governance",
      email: "ai@tw.et",
      is_suspended: false,
    });
    User.findAdminAuthById = async () => ({
      id: "aig-1",
      role: "ADMIN",
      admin_role: "ai_governance",
      email: "ai@tw.et",
      is_suspended: false,
    });
    AuditLog.insertAuditLog = async () => ({ id: "audit-rb" });

    mockQueryHandler = async (sql, params) => {
      if (sql.includes("FROM ai_engine_configs") && sql.includes("FOR UPDATE")) {
        return { rows: [v1Row, v2Published] };
      }
      if (sql.includes("MAX(version_number)")) {
        return { rows: [{ max_ver: 2 }] };
      }
      if (sql.includes("INSERT INTO ai_engine_configs")) {
        return {
          rows: [
            {
              id: "33333333-3333-4333-8333-333333333333",
              version_number: params[0],
              name: params[1],
              status: "published",
              model_key: params[2],
              weights: JSON.parse(params[3]),
              base_total: params[4],
              bonus_weight: params[5],
              config_hash: params[6],
              rolled_back_from_version_id: params[9],
              reason: params[10],
            },
          ],
        };
      }
      // Debugger queries
      if (sql.includes("FROM employee_profiles ep") && sql.includes("WHERE ep.user_id = $1")) {
        return {
          rows: [
            {
              user_id: "cand-uuid-1234",
              profession: "Nurse",
              clinical_specialty: "Pediatrics",
              city: "Addis Ababa",
              location: "Addis Ababa",
              work_type: "Full-time",
              work_mode: "On-site",
              salary_min: 20000,
              salary_max: 35000,
              institution_type: "Hospital",
              languages: ["Amharic", "English"],
              culture: "Collaborative",
              health_priorities: ["Primary Care"],
              free_text: "Pediatric ward experience",
              // Ensure even if present, forbidden keys never leak
              full_name: "Abebe Bikila",
              email: "secret@tenawork.et",
              license_number: "EFDA-99999",
            },
          ],
        };
      }
      if (sql.includes("FROM jobs j") && sql.includes("WHERE j.id = $1")) {
        return {
          rows: [
            {
              id: "job-uuid-1234",
              title: "Pediatric Nurse",
              city: "Addis Ababa",
              location: "Bole",
              work_type: "Full-time",
              work_mode: "On-site",
              salary_min: 22000,
              salary_max: 30000,
              institution_type: "Hospital",
              languages: ["Amharic"],
              culture: "Collaborative",
              health_priorities: ["Primary Care"],
              description: "Pediatric ward nurse needed",
            },
          ],
        };
      }
      return { rows: [] };
    };

    const rbRes = await fetch(`${baseUrl}/admin/ai/configs/${v1Row.id}/rollback`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${makeToken("aig-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "Reverting strict gate regression" }),
    });
    assert.equal(rbRes.status, 200);
    const rbBody = await rbRes.json();
    assert.equal(rbBody.data.version_number, 3);
    assert.equal(rbBody.data.rolled_back_from_version_id, v1Row.id);

    const dbgRes = await fetch(`${baseUrl}/admin/ai/debug`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${makeToken("aig-1")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        employeeUserId: "cand-uuid-1234",
        jobId: "job-uuid-1234",
      }),
    });
    assert.equal(dbgRes.status, 200);
    const dbgText = await dbgRes.text();
    assert.ok(!dbgText.includes("Abebe Bikila"));
    assert.ok(!dbgText.includes("secret@tenawork.et"));
    assert.ok(!dbgText.includes("EFDA-99999"));
    const dbgJson = JSON.parse(dbgText);
    assert.equal(dbgJson.data.score > 0, true);
    assert.equal(dbgJson.data.factors.length, 9);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    AuditLog.insertAuditLog = origInsertAudit;
    mockQueryHandler = origQueryHandler;
  }
});

test("Published config cache invalidates on publish and falls back to v1 baseline on DB error", async () => {
  const origQueryHandler = mockQueryHandler;
  const origWarn = console.warn;

  try {
    console.warn = () => {};
    AiConfig.invalidatePublishedConfigCache();

    // DB error falls back safely without throwing
    mockQueryHandler = async () => {
      throw new Error("connection failed");
    };
    const fallbackCfg = await AiConfig.getPublishedConfigWithFallback();
    assert.equal(fallbackCfg.source, "fallback");
    assert.equal(fallbackCfg.weights.location, 25);

    // Subsequent DB publish isn't picked up until cache invalidates, then updates immediately
    const customWeights = { ...DEFAULT_WEIGHTS, location: 40, salary: 5 };
    mockQueryHandler = async (sql) => {
      if (sql.includes("FROM ai_engine_configs") && sql.includes("status = 'published'")) {
        return {
          rows: [
            {
              id: "cfg-custom",
              version_number: 5,
              name: "Custom",
              status: "published",
              model_key: "strict_location_v1",
              weights: customWeights,
              base_total: 100,
              bonus_weight: 5,
              config_hash: computeConfigHash({
                modelKey: "strict_location_v1",
                weights: customWeights,
              }),
            },
          ],
        };
      }
      return { rows: [] };
    };

    const stillCached = await AiConfig.getPublishedConfigWithFallback();
    assert.equal(stillCached.source, "fallback");

    AiConfig.invalidatePublishedConfigCache();
    const fresh = await AiConfig.getPublishedConfigWithFallback();
    assert.equal(fresh.source, "db");
    assert.equal(fresh.version_number, 5);
    assert.equal(fresh.model_key, "strict_location_v1");
    assert.equal(fresh.weights.location, 40);
  } finally {
    console.warn = origWarn;
    AiConfig.invalidatePublishedConfigCache();
    mockQueryHandler = origQueryHandler;
  }
});

test("matchController forwards published AI config to aiClient", async () => {
  const origFindByUserId = EmployeeProfile.findByUserId;
  const origFindJobs = Match.findNonDismissedActiveJobs;
  const origPost = aiService.aiClient.post;
  const origGetPublished = AiConfig.getPublishedConfigWithFallback;

  let sentBody = null;
  try {
    AiConfig.getPublishedConfigWithFallback = async () => ({
      version_number: 7,
      model_key: "strict_location_v1",
      weights: { ...DEFAULT_WEIGHTS, location: 35, salary: 10 },
    });
    EmployeeProfile.findByUserId = async () => ({
      user_id: "cand-1",
      location: "Addis Ababa",
    });
    Match.findNonDismissedActiveJobs = async () => [
      { id: "job-1", title: "RN", city: "Addis Ababa" },
    ];
    aiService.aiClient.post = async (_url, body) => {
      sentBody = body;
      return { data: { matches: [{ job_id: "job-1", score: 85, breakdown: {} }] } };
    };

    const res = await fetch(`${baseUrl}/matches/employee`, {
      method: "POST",
      headers: { Authorization: `Bearer ${makeToken("cand-1", "EMPLOYEE")}` },
    });
    assert.equal(res.status, 200);
    assert.equal(sentBody.model_key, "strict_location_v1");
    assert.equal(sentBody.weights.location, 35);
  } finally {
    EmployeeProfile.findByUserId = origFindByUserId;
    Match.findNonDismissedActiveJobs = origFindJobs;
    aiService.aiClient.post = origPost;
    AiConfig.getPublishedConfigWithFallback = origGetPublished;
  }
});
