const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

const mockTxCalls = [];
let mockQueryHandler = async () => ({ rows: [] });
const mockClient = {
  async query(sql, params) {
    mockTxCalls.push(String(sql));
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

const User = require("../src/repositories/user.repository");
const AuditLog = require("../src/repositories/auditLog.repository");
const Taxonomy = require("../src/repositories/taxonomy.repository");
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
  await new Promise((resolve) => server.close(resolve));
});

test("Taxonomy admin routes require super_admin (non-super_admin gets 403) while GET /taxonomy returns active terms", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origInsertAudit = AuditLog.insertAuditLog;
  const origListPublic = Taxonomy.listActivePublicTerms;

  User.findAuthStatusById = async (id) => ({ id, is_suspended: false });
  AuditLog.insertAuditLog = async (e) => ({ id: "aud-1", ...e });

  try {
    // support admin blocked with 403
    User.findAdminAuthById = async () => ({
      id: "sup-1",
      email: "sup@tenawork.et",
      role: "ADMIN",
      admin_role: "support",
    });
    const supRes = await fetch(`${baseUrl}/admin/taxonomy`, {
      headers: { Authorization: `Bearer ${makeToken("sup-1", "ADMIN")}` },
    });
    assert.equal(supRes.status, 403);

    // credentialing_reviewer blocked with 403
    User.findAdminAuthById = async () => ({
      id: "rev-1",
      email: "rev@tenawork.et",
      role: "ADMIN",
      admin_role: "credentialing_reviewer",
    });
    const revRes = await fetch(`${baseUrl}/admin/taxonomy`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("rev-1", "ADMIN")}`,
      },
      body: JSON.stringify({
        category: "specialty",
        name: "Oncology",
        reason: "Add oncology",
      }),
    });
    assert.equal(revRes.status, 403);

    // Any authenticated role can fetch active public taxonomy terms
    Taxonomy.listActivePublicTerms = async ({ category }) => {
      assert.equal(category, "specialty");
      return [
        {
          id: "t-1",
          slug: "pediatrics",
          name: "Pediatrics",
          category: "specialty",
          synonyms: ["Paediatrics"],
        },
      ];
    };
    const empPublicRes = await fetch(`${baseUrl}/taxonomy?category=specialty`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYEE")}` },
    });
    assert.equal(empPublicRes.status, 200);
    const pubJson = await empPublicRes.json();
    assert.equal(pubJson.data.length, 1);
    assert.equal(pubJson.data[0].name, "Pediatrics");
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    AuditLog.insertAuditLog = origInsertAudit;
    Taxonomy.listActivePublicTerms = origListPublic;
  }
});

test("Taxonomy mutations require reason (400), reject duplicate names/synonyms (409), and reject invalid merges (409)", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origInsertAudit = AuditLog.insertAuditLog;

  User.findAuthStatusById = async (id) => ({ id, is_suspended: false });
  User.findAdminAuthById = async () => ({
    id: "super-1",
    email: "super@tenawork.et",
    role: "ADMIN",
    admin_role: "super_admin",
  });
  AuditLog.insertAuditLog = async (e) => ({ id: "aud-1", ...e });

  const existingTerms = [
    {
      id: "11111111-1111-1111-1111-111111111111",
      category: "specialty",
      slug: "pediatrics",
      name: "Pediatrics",
      synonyms: ["Paediatrics", "Child Care"],
      status: "active",
      version: 1,
    },
    {
      id: "22222222-2222-2222-2222-222222222222",
      category: "specialty",
      slug: "old-icu",
      name: "Old ICU",
      synonyms: [],
      status: "merged",
      merged_into_id: "11111111-1111-1111-1111-111111111111",
      version: 2,
    },
    {
      id: "33333333-3333-3333-3333-333333333333",
      category: "language",
      slug: "amharic",
      name: "Amharic",
      synonyms: ["am"],
      status: "active",
      version: 1,
    },
  ];

  mockQueryHandler = async (sql, params) => {
    if (sql.includes("FROM taxonomy_terms") && sql.includes("WHERE t.id = $1")) {
      const found = existingTerms.find((t) => t.id === params[0]);
      return { rows: found ? [found] : [] };
    }
    if (sql.includes("FROM taxonomy_terms") && sql.includes("WHERE category = $1")) {
      return { rows: existingTerms.filter((t) => t.category === params[0]) };
    }
    return { rows: [] };
  };

  try {
    const token = makeToken("super-1", "ADMIN");

    // Missing reason -> 400
    const missingReason = await fetch(`${baseUrl}/admin/taxonomy`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        category: "specialty",
        name: "Neurology",
        reason: "ok",
      }),
    });
    assert.equal(missingReason.status, 400);

    // Duplicate name matching another term's synonym (case-insensitive) -> 409
    const dupSynName = await fetch(`${baseUrl}/admin/taxonomy`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        category: "specialty",
        name: "child care",
        reason: "Duplicate synonym test",
      }),
    });
    assert.equal(dupSynName.status, 409);

    // Synonym colliding with existing term name -> 409
    const dupSyn = await fetch(`${baseUrl}/admin/taxonomy`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        category: "specialty",
        name: "Neonatology",
        synonyms: ["pediatrics"],
        reason: "Collision test",
      }),
    });
    assert.equal(dupSyn.status, 409);

    // Merge into self -> 409
    const mergeSelf = await fetch(
      `${baseUrl}/admin/taxonomy/11111111-1111-1111-1111-111111111111/merge`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetTermId: "11111111-1111-1111-1111-111111111111",
          reason: "Self merge attempt",
        }),
      },
    );
    assert.equal(mergeSelf.status, 409);

    // Merge into already-merged term -> 409
    const mergeIntoMerged = await fetch(
      `${baseUrl}/admin/taxonomy/11111111-1111-1111-1111-111111111111/merge`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetTermId: "22222222-2222-2222-2222-222222222222",
          reason: "Chain merge attempt",
        }),
      },
    );
    assert.equal(mergeIntoMerged.status, 409);

    // Merge into different category -> 409
    const mergeCrossCat = await fetch(
      `${baseUrl}/admin/taxonomy/11111111-1111-1111-1111-111111111111/merge`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetTermId: "33333333-3333-3333-3333-333333333333",
          reason: "Cross-category merge attempt",
        }),
      },
    );
    assert.equal(mergeCrossCat.status, 409);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    AuditLog.insertAuditLog = origInsertAudit;
  }
});

test("Taxonomy rollback on audit failure leaves no partial commit and jobCount is null (N/A) for specialty/license_type", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindAuthStatus = User.findAuthStatusById;
  const origInsertAudit = AuditLog.insertAuditLog;
  const origMergeTerms = Taxonomy.mergeTerms;

  User.findAuthStatusById = async (id) => ({ id, is_suspended: false });
  User.findAdminAuthById = async () => ({
    id: "super-1",
    email: "super@tenawork.et",
    role: "ADMIN",
    admin_role: "super_admin",
  });

  Taxonomy.mergeTerms = async () => ({
    sourcePrevious: { id: "s1", category: "language", name: "OldLang", synonyms: [], status: "active", version: 1 },
    sourceUpdated: { id: "s1", category: "language", name: "OldLang", synonyms: [], status: "merged", merged_into_id: "t1", version: 2 },
    targetPrevious: { id: "t1", category: "language", name: "Oromo", synonyms: [], status: "active", version: 1 },
    targetUpdated: { id: "t1", category: "language", name: "Oromo", synonyms: ["OldLang"], status: "active", version: 2 },
    rewrites: { profiles: 2, jobs: 1 },
  });

  AuditLog.insertAuditLog = async () => {
    throw new Error("Audit log storage failure");
  };

  mockTxCalls.length = 0;

  try {
    const res = await fetch(`${baseUrl}/admin/taxonomy/s1/merge`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("super-1", "ADMIN")}`,
      },
      body: JSON.stringify({
        targetTermId: "t1",
        reason: "Consolidate duplicate language",
      }),
    });
    assert.equal(res.status, 500);
    assert.ok(mockTxCalls.includes("BEGIN"));
    assert.ok(mockTxCalls.includes("ROLLBACK"));
    assert.ok(!mockTxCalls.includes("COMMIT"));

    // Usage count returns jobCount: null for specialty/license_type
    mockQueryHandler = async () => ({ rows: [{ cnt: 4 }] });
    const specUsage = await Taxonomy.computeUsageCountsForTerm({
      category: "specialty",
      name: "Pediatrics",
      synonyms: [],
    });
    assert.equal(specUsage.profileCount, 4);
    assert.equal(specUsage.jobCount, null);

    const langUsage = await Taxonomy.computeUsageCountsForTerm({
      category: "language",
      name: "Oromo",
      synonyms: [],
    });
    assert.equal(langUsage.profileCount, 4);
    assert.equal(langUsage.jobCount, 4);
  } finally {
    User.findAdminAuthById = origFindAdmin;
    User.findAuthStatusById = origFindAuthStatus;
    AuditLog.insertAuditLog = origInsertAudit;
    Taxonomy.mergeTerms = origMergeTerms;
  }
});
