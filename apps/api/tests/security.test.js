const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

// Stub DB connection before loading app/repositories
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
const Job = require("../src/repositories/job.repository");
const EmployeeProfile = require("../src/repositories/employeeProfile.repository");
const Application = require("../src/repositories/application.repository");
const Conversation = require("../src/repositories/conversation.repository");
const aiClient = require("../src/services/aiClient");

const origMatchEmployer = aiClient.matchEmployer;
aiClient.matchEmployer = async (_desired, candidates) => ({
  matches: candidates.map((c, idx) => ({
    candidate_id: c.user_id,
    score: 90 - idx * 5,
    breakdown: { location: 25 },
  })),
});

const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

const employerToken = (id = "emp-1") =>
  jwt.sign({ id, email: `${id}@hospital.et`, role: "EMPLOYER" }, process.env.JWT_SECRET);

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

test("POST /auth/register rejects ADMIN role with 400 and allows EMPLOYEE/EMPLOYER", async () => {
  let createCalls = 0;
  const origCreate = User.createWithProfile;
  User.createWithProfile = async ({ email, full_name, role }) => {
    createCalls++;
    return { id: "new-user-1", email, full_name, role };
  };

  try {
    const adminRes = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: "Attacker",
        email: "attacker@example.com",
        password: "Password123!",
        role: "ADMIN",
      }),
    });
    assert.equal(adminRes.status, 400);
    assert.equal(createCalls, 0);

    const empRes = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: "Selam Tesfaye",
        email: "selam@example.com",
        password: "Password123!",
        role: "EMPLOYEE",
      }),
    });
    const empBody = await empRes.json();
    assert.equal(empRes.status, 201);
    assert.equal(empBody.data.user.role, "EMPLOYEE");
    assert.equal(createCalls, 1);
  } finally {
    User.createWithProfile = origCreate;
  }
});

test("POST /matches/employer enforces job ownership and redacts license & unapplied emails", async () => {
  const origFindById = Job.findById;
  const origFindAll = EmployeeProfile.findAllWithUsers;
  const origFindAppIds = Application.findApplicantIdsByJobId;

  Job.findById = async (jobId) => {
    if (jobId === "job-owned") {
      return {
        id: "job-owned",
        employer_id: "emp-1",
        is_active: true,
        location: "Addis Ababa",
        work_type: "Full-time",
      };
    }
    if (jobId === "job-other") {
      return {
        id: "job-other",
        employer_id: "emp-2",
        is_active: true,
      };
    }
    return null;
  };

  EmployeeProfile.findAllWithUsers = async () => [
    {
      id: "prof-1",
      user_id: "cand-applied",
      full_name: "Selam Tesfaye",
      email: "selam@example.com",
      professional_license: "ETH-RN-99999",
      location: "Addis Ababa",
      work_type: "Full-time",
      languages: ["Amharic"],
      health_priorities: ["Patient safety"],
    },
    {
      id: "prof-2",
      user_id: "cand-not-applied",
      full_name: "Dawit Bekele",
      email: "dawit@example.com",
      professional_license: "ETH-RN-88888",
      location: "Addis Ababa",
      work_type: "Full-time",
      languages: ["English"],
      health_priorities: ["Primary Care"],
    },
  ];

  Application.findApplicantIdsByJobId = async () => ["cand-applied"];

  try {
    const forbiddenRes = await fetch(`${baseUrl}/matches/employer`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${employerToken("emp-1")}`,
      },
      body: JSON.stringify({ jobId: "job-other" }),
    });
    assert.equal(forbiddenRes.status, 403);

    const okRes = await fetch(`${baseUrl}/matches/employer`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${employerToken("emp-1")}`,
      },
      body: JSON.stringify({ jobId: "job-owned" }),
    });
    const okBody = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.equal(okBody.data.length, 2);

    const applied = okBody.data.find((c) => c.candidate_id === "cand-applied");
    const notApplied = okBody.data.find(
      (c) => c.candidate_id === "cand-not-applied",
    );

    assert.equal(applied.has_applied, true);
    assert.equal(applied.email, "selam@example.com");
    assert.equal("professional_license" in applied, false);

    assert.equal(notApplied.has_applied, false);
    assert.equal("email" in notApplied, false);
    assert.equal("professional_license" in notApplied, false);
  } finally {
    Job.findById = origFindById;
    EmployeeProfile.findAllWithUsers = origFindAll;
    Application.findApplicantIdsByJobId = origFindAppIds;
  }
});

test("POST /conversations verifies jobId belongs to the employer", async () => {
  const origUserFind = User.findById;
  const origJobFind = Job.findById;
  const origCreateConv = Conversation.createOrUpdateWithInitialMessage;

  User.findById = async () => ({ id: "cand-1", role: "EMPLOYEE" });
  Job.findById = async (jobId) =>
    jobId === "job-owned"
      ? { id: "job-owned", employer_id: "emp-1" }
      : { id: "job-other", employer_id: "emp-2" };
  Conversation.createOrUpdateWithInitialMessage = async ({ employerId, candidateId, jobId }) => ({
    conversation: { id: "conv-1", employer_id: employerId, candidate_id: candidateId, job_id: jobId },
    message: { id: "msg-1", body: "Hello" },
  });

  try {
    const forbiddenRes = await fetch(`${baseUrl}/conversations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${employerToken("emp-1")}`,
      },
      body: JSON.stringify({
        candidateId: "cand-1",
        jobId: "job-other",
        message: "Hi there",
      }),
    });
    assert.equal(forbiddenRes.status, 403);

    const okRes = await fetch(`${baseUrl}/conversations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${employerToken("emp-1")}`,
      },
      body: JSON.stringify({
        candidateId: "cand-1",
        jobId: "job-owned",
        message: "Hi there",
      }),
    });
    assert.equal(okRes.status, 201);
  } finally {
    User.findById = origUserFind;
    Job.findById = origJobFind;
    Conversation.createOrUpdateWithInitialMessage = origCreateConv;
  }
});
