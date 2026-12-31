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

const Job = require("../src/repositories/job.repository");
const Application = require("../src/repositories/application.repository");
const ApiError = require("../src/utils/apiError");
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

test("POST /jobs and PUT /jobs/:id validate workType, workMode, and stored salary range", async () => {
  const origFindById = Job.findById;
  const origCreate = Job.create;
  const origUpdate = Job.updateById;

  Job.findById = async () => ({
    id: "job-1",
    employer_id: "emp-1",
    salary_min: 20000,
    salary_max: 40000,
    is_active: true,
  });
  Job.create = async (employerId, payload) => ({
    id: "job-new",
    employer_id: employerId,
    ...payload,
  });
  Job.updateById = async (id, payload) => ({ id, ...payload });

  try {
    // Reject invalid workType ("ONSITE")
    const badType = await fetch(`${baseUrl}/jobs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({
        title: "ICU Nurse",
        location: "Addis Ababa",
        institutionType: "Hospital",
        workType: "ONSITE",
        workMode: "On-site",
        salaryMin: 20000,
        salaryMax: 35000,
      }),
    });
    assert.equal(badType.status, 400);

    // Reject missing/invalid workMode
    const badMode = await fetch(`${baseUrl}/jobs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({
        title: "ICU Nurse",
        location: "Addis Ababa",
        institutionType: "Hospital",
        workType: "Full-time",
        workMode: "Anywhere",
        salaryMin: 20000,
        salaryMax: 35000,
      }),
    });
    assert.equal(badMode.status, 400);

    // Accept valid POST with Public Hospital and Critical Care / Mental Health
    const okCreate = await fetch(`${baseUrl}/jobs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({
        title: "ICU Nurse",
        location: "Addis Ababa",
        institutionType: "Public Hospital",
        healthPriorities: ["Critical Care", "Mental Health"],
        workType: "Full-time",
        workMode: "On-site",
        salaryMin: 20000,
        salaryMax: 35000,
      }),
    });
    assert.equal(okCreate.status, 201);

    // Reject unknown institutionType
    const badInstitution = await fetch(`${baseUrl}/jobs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({
        title: "ICU Nurse",
        location: "Addis Ababa",
        institutionType: "Spa",
        workType: "Full-time",
        workMode: "On-site",
        salaryMin: 20000,
        salaryMax: 35000,
      }),
    });
    assert.equal(badInstitution.status, 400);

    // PUT must validate salaryMax against stored salary_min (20000)
    const badPutMax = await fetch(`${baseUrl}/jobs/job-1`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({ salaryMax: 15000 }),
    });
    assert.equal(badPutMax.status, 400);

    // PUT must validate salaryMin against stored salary_max (40000)
    const badPutMin = await fetch(`${baseUrl}/jobs/job-1`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({ salaryMin: 45000 }),
    });
    assert.equal(badPutMin.status, 400);

    // Valid PUT succeeds
    const okPut = await fetch(`${baseUrl}/jobs/job-1`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({ workMode: "Hybrid", salaryMax: 45000 }),
    });
    assert.equal(okPut.status, 200);
  } finally {
    Job.findById = origFindById;
    Job.create = origCreate;
    Job.updateById = origUpdate;
  }
});

test("POST /applications enforces coverLetter max length, 404 inactive job, and 409 duplicate", async () => {
  const origFindActive = Job.findActiveById;
  const origAppCreate = Application.create;

  try {
    // Cover letter > 2000 rejected with 400
    const longRes = await fetch(`${baseUrl}/applications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("cand-1", "EMPLOYEE")}`,
      },
      body: JSON.stringify({
        jobId: "job-1",
        coverLetter: "x".repeat(2001),
      }),
    });
    assert.equal(longRes.status, 400);

    // Inactive job returns 404
    Job.findActiveById = async () => null;
    const inactiveRes = await fetch(`${baseUrl}/applications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("cand-1", "EMPLOYEE")}`,
      },
      body: JSON.stringify({ jobId: "job-inactive" }),
    });
    assert.equal(inactiveRes.status, 404);

    // Duplicate application returns 409
    Job.findActiveById = async () => ({ id: "job-1", is_active: true });
    Application.create = async () => {
      throw new ApiError("You have already applied to this job", 409);
    };
    const dupRes = await fetch(`${baseUrl}/applications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("cand-1", "EMPLOYEE")}`,
      },
      body: JSON.stringify({ jobId: "job-1", coverLetter: "Hello" }),
    });
    assert.equal(dupRes.status, 409);
  } finally {
    Job.findActiveById = origFindActive;
    Application.create = origAppCreate;
  }
});

test("Public GET /jobs and GET /jobs/:id omit employer_id, lat, lng and POST /applications requires EMPLOYEE auth", async () => {
  const prevMockQuery = mockDbQuery;
  const queries = [];

  mockDbQuery = async (sql) => {
    queries.push(sql);
    if (sql.includes("COUNT(*)::int AS total")) {
      return { rows: [{ total: 1 }] };
    }
    return {
      rows: [
        {
          id: "job-pub-1",
          title: "Pediatric Nurse",
          city: "Addis Ababa",
          location: "Addis Ababa",
          work_type: "Full-time",
          work_mode: "On-site",
          company_name: "Black Lion Hospital",
        },
      ],
    };
  };

  try {
    const listRes = await fetch(`${baseUrl}/jobs`);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.data.length, 1);
    assert.equal("employer_id" in listBody.data[0], false);
    assert.equal("lat" in listBody.data[0], false);
    assert.equal("lng" in listBody.data[0], false);

    const detailRes = await fetch(`${baseUrl}/jobs/job-pub-1`);
    assert.equal(detailRes.status, 200);
    const detailBody = await detailRes.json();
    assert.equal("employer_id" in detailBody.data, false);
    assert.equal("lat" in detailBody.data, false);
    assert.equal("lng" in detailBody.data, false);

    const selectQueries = queries.filter((q) => !q.includes("COUNT(*)"));
    assert.equal(selectQueries.length, 2);
    for (const q of selectQueries) {
      assert.equal(q.includes("j.*"), false);
      assert.equal(/\bj\.employer_id\b/.test(q.split("FROM")[0]), false);
      assert.equal(/\bj\.lat\b/.test(q.split("FROM")[0]), false);
      assert.equal(/\bj\.lng\b/.test(q.split("FROM")[0]), false);
    }

    const unauthApply = await fetch(`${baseUrl}/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "job-pub-1" }),
    });
    assert.equal(unauthApply.status, 401);

    const unauthSave = await fetch(`${baseUrl}/saved-jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "job-pub-1" }),
    });
    assert.equal(unauthSave.status, 401);

    const employerApply = await fetch(`${baseUrl}/applications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({ jobId: "job-pub-1" }),
    });
    assert.equal(employerApply.status, 403);
  } finally {
    mockDbQuery = prevMockQuery;
  }
});

test("GET /applications scopes strictly to req.user.id and returns isActive, city, coverLetter, and Healthcare employer fallback", async () => {
  const prevMockQuery = mockDbQuery;
  const rowsByUser = {
    "cand-a": [
      {
        id: "app-a1",
        job_id: "job-1",
        job_title: "ICU Nurse",
        job_location: "Bole",
        job_city: "Addis Ababa",
        job_is_active: true,
        institution_name: "Black Lion Hospital",
        cover_letter: "Candidate A private cover letter",
        applied_at: "2026-12-10T10:00:00.000Z",
        status: "SHORTLISTED",
      },
      {
        id: "app-a2",
        job_id: "job-2",
        job_title: "Pediatrician",
        job_location: "Adama",
        job_city: null,
        job_is_active: false,
        institution_name: null,
        cover_letter: null,
        applied_at: "2026-12-09T10:00:00.000Z",
        status: "REJECTED",
      },
    ],
    "cand-b": [
      {
        id: "app-b1",
        job_id: "job-3",
        job_title: "Surgeon",
        job_location: "Hawassa",
        job_city: "Hawassa",
        job_is_active: true,
        institution_name: "Hawassa Referral",
        cover_letter: "Candidate B secret cover letter",
        applied_at: "2026-12-11T10:00:00.000Z",
        status: "PENDING",
      },
    ],
  };

  mockDbQuery = async (sql, params) => {
    if (sql.includes("is_suspended")) {
      return { rows: [{ id: params[0], is_suspended: false }] };
    }
    assert.ok(sql.includes("WHERE a.professional_id = $1"));
    assert.ok(sql.includes("j.is_active AS job_is_active"));
    assert.ok(sql.includes("j.city AS job_city"));
    const userId = params[0];
    return { rows: rowsByUser[userId] || [] };
  };

  try {
    const unauth = await fetch(`${baseUrl}/applications`);
    assert.equal(unauth.status, 401);

    const empRes = await fetch(`${baseUrl}/applications`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    assert.equal(empRes.status, 403);

    const resA = await fetch(`${baseUrl}/applications`, {
      headers: { Authorization: `Bearer ${makeToken("cand-a", "EMPLOYEE")}` },
    });
    assert.equal(resA.status, 200);
    const bodyA = await resA.json();
    assert.equal(bodyA.data.length, 2);
    assert.equal(bodyA.data[0].coverLetter, "Candidate A private cover letter");
    assert.equal(bodyA.data[0].city, "Addis Ababa");
    assert.equal(bodyA.data[0].isActive, true);
    assert.equal("updatedAt" in bodyA.data[0], false);
    assert.equal(bodyA.data[1].institution, "Healthcare employer");
    assert.equal(bodyA.data[1].isActive, false);
    assert.equal(bodyA.data[1].coverLetter, "");
    assert.equal(
      bodyA.data.some((row) => row.coverLetter.includes("Candidate B")),
      false,
    );

    const resB = await fetch(`${baseUrl}/applications`, {
      headers: { Authorization: `Bearer ${makeToken("cand-b", "EMPLOYEE")}` },
    });
    assert.equal(resB.status, 200);
    const bodyB = await resB.json();
    assert.equal(bodyB.data.length, 1);
    assert.equal(bodyB.data[0].id, "app-b1");
    assert.equal(
      bodyB.data.some((row) => row.coverLetter.includes("Candidate A")),
      false,
    );
  } finally {
    mockDbQuery = prevMockQuery;
  }
});
