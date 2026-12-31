const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

let mockDbQuery = async () => ({ rows: [] });

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: (...args) => mockDbQuery(...args),
    pool: {
      connect: async () => ({
        query: (...args) => mockDbQuery(...args),
        release: () => {},
      }),
    },
  },
};

const EmployeeProfile = require("../src/repositories/employeeProfile.repository");
const Job = require("../src/repositories/job.repository");
const Application = require("../src/repositories/application.repository");
const aiService = require("../src/services/aiClient");
const User = require("../src/repositories/user.repository");
const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

const makeToken = (id, role) =>
  jwt.sign({ id, email: `${id}@test.et`, role }, process.env.JWT_SECRET);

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

test("POST /matches/employer sends numeric salary_offer_* and salary_expectation_* keys to AI engine", async () => {
  const origFindById = Job.findById;
  const origFindAll = EmployeeProfile.findAllWithUsers;
  const origFindAppIds = Application.findApplicantIdsByJobId;
  const origPost = aiService.aiClient.post;

  let sentPayload = null;

  Job.findById = async () => ({
    id: "job-owned",
    employer_id: "emp-1",
    is_active: true,
    city: "Addis Ababa",
    location: "Bole",
    salary_min: "20000.00",
    salary_max: "40000.00",
  });

  EmployeeProfile.findAllWithUsers = async () => [
    {
      id: "prof-1",
      user_id: "cand-1",
      full_name: "Selam Tesfaye",
      is_complete: true,
      location: "Addis Ababa",
      salary_min: "25000.00",
      salary_max: "35000.00",
      health_priorities: ["primary care", "Unknown personal note", "Critical Care"],
    },
  ];

  Application.findApplicantIdsByJobId = async () => [];

  aiService.aiClient.post = async (_url, payload) => {
    sentPayload = payload;
    return {
      data: {
        matches: [
          {
            candidate_id: "cand-1",
            score: 45,
            breakdown: { location: 25, salary: 20 },
          },
        ],
      },
    };
  };

  try {
    const res = await fetch(`${baseUrl}/matches/employer`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({ jobId: "job-owned" }),
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(sentPayload.desired_profile.salary_offer_min, 20000);
    assert.equal(sentPayload.desired_profile.salary_offer_max, 40000);
    assert.equal(sentPayload.candidates[0].salary_expectation_min, 25000);
    assert.equal(sentPayload.candidates[0].salary_expectation_max, 35000);
    assert.equal(body.data[0].breakdown.salary, 20);
    assert.deepEqual(body.data[0].health_priorities, [
      "Primary Care",
      "Critical Care",
    ]);
  } finally {
    Job.findById = origFindById;
    EmployeeProfile.findAllWithUsers = origFindAll;
    Application.findApplicantIdsByJobId = origFindAppIds;
    aiService.aiClient.post = origPost;
  }
});

test("EmployeeProfile.findAllWithUsers filters out incomplete profiles via is_complete = true", async () => {
  const prevQuery = mockDbQuery;
  let capturedSql = "";

  mockDbQuery = async (sql) => {
    capturedSql = sql;
    return { rows: [{ user_id: "cand-complete", is_complete: true }] };
  };

  try {
    const rows = await EmployeeProfile.findAllWithUsers();
    assert.equal(rows.length, 1);
    assert.match(capturedSql, /WHERE\s+p\.is_complete\s*=\s*true/i);
  } finally {
    mockDbQuery = prevQuery;
  }
});

test("GET /jobs/:jobId/applications uses users.full_name instead of email prefix", async () => {
  const prevQuery = mockDbQuery;
  const origFindById = Job.findById;
  let capturedAppSql = "";

  Job.findById = async () => ({
    id: "job-1",
    employer_id: "emp-1",
    is_active: true,
  });

  mockDbQuery = async (sql) => {
    capturedAppSql = sql;
    return {
      rows: [
        {
          id: "app-1",
          job_id: "job-1",
          professional_id: "cand-1",
          applicant_name: "Selam Tesfaye",
          applicant_email: "nurse99@hospital.et",
          status: "PENDING",
          applied_at: "2026-12-10T09:00:00.000Z",
        },
        {
          id: "app-2",
          job_id: "job-1",
          professional_id: "cand-2",
          applicant_name: null,
          applicant_email: "secretprefix@hospital.et",
          status: "REVIEWING",
          applied_at: "2026-12-10T08:00:00.000Z",
        },
      ],
    };
  };

  try {
    const res = await fetch(`${baseUrl}/jobs/job-1/applications`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.match(capturedAppSql, /u\.full_name\s+AS\s+applicant_name/i);
    assert.equal(body.data[0].name, "Selam Tesfaye");
    assert.equal(body.data[1].name, "Professional");
  } finally {
    Job.findById = origFindById;
    mockDbQuery = prevQuery;
  }
});

test("GET /jobs/my-jobs/:id and /employers/me/jobs/:id return owned inactive jobs and enforce EMPLOYER + ownership", async () => {
  const origFindById = Job.findById;
  const origFindActiveById = Job.findActiveById;

  Job.findById = async (id) => {
    if (id === "job-inactive") {
      return {
        id: "job-inactive",
        employer_id: "emp-1",
        title: "Draft ICU Role",
        is_active: false,
      };
    }
    if (id === "job-other") {
      return {
        id: "job-other",
        employer_id: "emp-2",
        title: "Other Employer Role",
        is_active: false,
      };
    }
    return null;
  };
  Job.findActiveById = async () => null;

  try {
    const unauth = await fetch(`${baseUrl}/jobs/my-jobs/job-inactive`);
    assert.equal(unauth.status, 401);

    const employeeRes = await fetch(`${baseUrl}/jobs/my-jobs/job-inactive`, {
      headers: { Authorization: `Bearer ${makeToken("cand-1", "EMPLOYEE")}` },
    });
    assert.equal(employeeRes.status, 403);

    const otherOwnerRes = await fetch(`${baseUrl}/jobs/my-jobs/job-other`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    assert.equal(otherOwnerRes.status, 403);

    const missingRes = await fetch(`${baseUrl}/jobs/my-jobs/nonexistent`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    assert.equal(missingRes.status, 404);

    // Owner can retrieve draft/inactive job via both /jobs/my-jobs/:id and /employers/me/jobs/:id
    const ownerRes = await fetch(`${baseUrl}/jobs/my-jobs/job-inactive`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    const ownerBody = await ownerRes.json();
    assert.equal(ownerRes.status, 200);
    assert.equal(ownerBody.data.id, "job-inactive");
    assert.equal(ownerBody.data.is_active, false);

    const aliasRes = await fetch(`${baseUrl}/employers/me/jobs/job-inactive`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    const aliasBody = await aliasRes.json();
    assert.equal(aliasRes.status, 200);
    assert.equal(aliasBody.data.id, "job-inactive");

    // Public GET /jobs/:id still hides inactive jobs (404)
    const publicRes = await fetch(`${baseUrl}/jobs/job-inactive`);
    assert.equal(publicRes.status, 404);
  } finally {
    Job.findById = origFindById;
    Job.findActiveById = origFindActiveById;
  }
});

test("GET /jobs/my-jobs filters by status=open (default), closed, and all", async () => {
  const prevQuery = mockDbQuery;
  const capturedSql = [];

  mockDbQuery = async (sql) => {
    capturedSql.push(sql);
    if (sql.includes("COUNT(*)::int AS total")) {
      return { rows: [{ total: 0 }] };
    }
    return { rows: [] };
  };

  try {
    const token = makeToken("emp-1", "EMPLOYER");

    await fetch(`${baseUrl}/jobs/my-jobs`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.ok(capturedSql.some((q) => q.includes("j.is_active = true")));

    capturedSql.length = 0;
    await fetch(`${baseUrl}/jobs/my-jobs?status=closed`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.ok(capturedSql.some((q) => q.includes("j.is_active = false")));

    capturedSql.length = 0;
    await fetch(`${baseUrl}/jobs/my-jobs?status=all`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(
      capturedSql.some((q) => q.includes("j.is_active =")),
      false,
    );
  } finally {
    mockDbQuery = prevQuery;
  }
});
