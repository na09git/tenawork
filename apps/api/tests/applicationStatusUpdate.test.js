const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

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

const Application = require("../src/repositories/application.repository");
const Job = require("../src/repositories/job.repository");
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

test("PATCH /applications/:id/status enforces EMPLOYER role, job ownership, valid status, and records history", async () => {
  const origFindByIdWithJob = Application.findByIdWithJob;
  const origUpdateStatus = Application.updateStatus;

  const history = [
    { status: "PENDING", changedAt: "2026-12-15T08:00:00.000Z" },
  ];

  Application.findByIdWithJob = async (id) => {
    if (id === "app-owned") {
      return {
        id: "app-owned",
        job_id: "job-1",
        professional_id: "cand-1",
        employer_id: "emp-owner",
        status: "PENDING",
      };
    }
    if (id === "app-other") {
      return {
        id: "app-other",
        job_id: "job-2",
        professional_id: "cand-1",
        employer_id: "emp-other",
        status: "PENDING",
      };
    }
    return null;
  };

  Application.updateStatus = async (id, status) => {
    const now = new Date().toISOString();
    history.push({ status, changedAt: now });
    return {
      id,
      job_id: "job-1",
      professional_id: "cand-1",
      status,
      applied_at: "2026-12-15T08:00:00.000Z",
      updated_at: now,
      status_history: [...history],
    };
  };

  try {
    const ownerToken = makeToken("emp-owner", "EMPLOYER");
    const otherEmployerToken = makeToken("emp-other", "EMPLOYER");
    const candidateToken = makeToken("cand-1", "EMPLOYEE");

    // Unauthenticated -> 401
    const unauthRes = await fetch(`${baseUrl}/applications/app-owned/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "REVIEWING" }),
    });
    assert.equal(unauthRes.status, 401);

    // Non-employer -> 403
    const candRes = await fetch(`${baseUrl}/applications/app-owned/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${candidateToken}`,
      },
      body: JSON.stringify({ status: "REVIEWING" }),
    });
    assert.equal(candRes.status, 403);

    // Other employer does not own job -> 403
    const nonOwnerRes = await fetch(
      `${baseUrl}/applications/app-owned/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${otherEmployerToken}`,
        },
        body: JSON.stringify({ status: "REVIEWING" }),
      },
    );
    assert.equal(nonOwnerRes.status, 403);

    // Missing application -> 404
    const missingRes = await fetch(`${baseUrl}/applications/missing-id/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ status: "REVIEWING" }),
    });
    assert.equal(missingRes.status, 404);

    // Invalid status -> 400
    const badStatusRes = await fetch(
      `${baseUrl}/applications/app-owned/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ status: "PENDING" }),
      },
    );
    assert.equal(badStatusRes.status, 400);

    // Valid statuses succeed and append statusHistory
    for (const status of ["REVIEWING", "SHORTLISTED", "ACCEPTED", "REJECTED"]) {
      const res = await fetch(`${baseUrl}/applications/app-owned/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ status }),
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.data.status, status);
      assert.ok(body.data.updatedAt);
      assert.ok(
        body.data.statusHistory.some((entry) => entry.status === status),
      );
    }
  } finally {
    Application.findByIdWithJob = origFindByIdWithJob;
    Application.updateStatus = origUpdateStatus;
  }
});

test("GET /jobs/:jobId/applications enforces ownership and returns candidate headline, key fields, and status timestamps", async () => {
  const origJobFindById = Job.findById;
  const origAppFindByJobId = Application.findByJobId;

  Job.findById = async (id) =>
    id === "job-1" ? { id: "job-1", employer_id: "emp-1" } : null;

  Application.findByJobId = async () => [
    {
      id: "app-1",
      job_id: "job-1",
      professional_id: "cand-1",
      applicant_name: "Selam Tesfaye",
      applicant_email: "selam@tenawork.et",
      applicant_profession: "Registered nurse",
      applicant_clinical_specialty: "Adult intensive care",
      applicant_highest_qualification: "BSc Nursing",
      applicant_years_experience: "5",
      applicant_work_type: "Full-time",
      applicant_work_mode: "On-site",
      applicant_location: "Addis Ababa",
      applicant_verification_status: "verified",
      applicant_health_priorities: ["Critical Care", "Unknown internal tag"],
      cover_letter: "Excited to join the ICU team.",
      status: "SHORTLISTED",
      applied_at: "2026-12-14T10:00:00.000Z",
      updated_at: "2026-12-15T12:00:00.000Z",
      status_history: [
        { status: "PENDING", changedAt: "2026-12-14T10:00:00.000Z" },
        { status: "SHORTLISTED", changedAt: "2026-12-15T12:00:00.000Z" },
      ],
    },
  ];

  try {
    const ownerToken = makeToken("emp-1", "EMPLOYER");
    const otherToken = makeToken("emp-other", "EMPLOYER");

    const forbiddenRes = await fetch(`${baseUrl}/jobs/job-1/applications`, {
      headers: { Authorization: `Bearer ${otherToken}` },
    });
    assert.equal(forbiddenRes.status, 403);

    const res = await fetch(`${baseUrl}/jobs/job-1/applications`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    const applicant = body.data[0];
    assert.equal(applicant.name, "Selam Tesfaye");
    assert.equal(
      applicant.headline,
      "Registered nurse · Adult intensive care · BSc Nursing",
    );
    assert.equal(applicant.years_experience, 5);
    assert.equal(applicant.verification_status, "verified");
    assert.equal(applicant.status, "SHORTLISTED");
    assert.equal(applicant.updatedAt, "2026-12-15T12:00:00.000Z");
    assert.equal(applicant.statusHistory.length, 2);
    assert.deepEqual(applicant.health_priorities, ["Critical Care"]);
  } finally {
    Job.findById = origJobFindById;
    Application.findByJobId = origAppFindByJobId;
  }
});
