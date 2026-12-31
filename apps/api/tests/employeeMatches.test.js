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

const EmployeeProfile = require("../src/repositories/employeeProfile.repository");
const Match = require("../src/repositories/match.repository");
const aiService = require("../src/services/aiClient");
const User = require("../src/repositories/user.repository");
const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

const employeeToken = (id = "cand-1") =>
  jwt.sign({ id, email: `${id}@test.et`, role: "EMPLOYEE" }, process.env.JWT_SECRET);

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

test("aiClient.matchEmployee converts numeric strings, falls back city, and normalizes response shapes", async () => {
  const origPost = aiService.aiClient.post;
  let capturedPayload = null;

  const mockResponses = [
    {
      matches: [
        { job_id: "j1", score: 25, breakdown: { location: 25 } },
        { job_id: "j2", score: 70, breakdown: { location: 25 } },
      ],
    },
    {
      data: [
        { jobId: "j1", score: 10 },
        { jobId: "j2", score: 50 },
      ],
    },
    {
      recommendations: [
        { id: "j1", score: 15 },
        { id: "j2", score: 90 },
      ],
    },
    [
      { job_id: "j1", score: 0 },
      { job_id: "j2", score: 40 },
    ],
  ];

  try {
    for (const mockData of mockResponses) {
      aiService.aiClient.post = async (_url, payload) => {
        capturedPayload = payload;
        return { data: mockData };
      };

      const result = await aiService.matchEmployee(
        {
          location: "Dire Dawa",
          salary_min: "20000.00",
          salary_max: "40000",
          years_experience: "5.5",
        },
        [
          {
            id: "j1",
            city: "",
            location: "Dire Dawa",
            salary_min: "18000",
            salary_max: "30000",
          },
          {
            id: "j2",
            city: "Dire Dawa",
            location: "Sabian Street, Plot 4",
            salary_min: "25000",
            salary_max: null,
          },
        ],
      );

      assert.equal(typeof capturedPayload.preferences.salary_min, "number");
      assert.equal(capturedPayload.preferences.salary_min, 20000);
      assert.equal(capturedPayload.preferences.salary_max, 40000);
      assert.equal(capturedPayload.preferences.years_experience, 5.5);

      assert.equal(capturedPayload.jobs[0].city, "Dire Dawa");
      assert.equal(capturedPayload.jobs[0].salary_min, 18000);
      assert.equal(capturedPayload.jobs[0].salary_max, 30000);
      assert.equal(capturedPayload.jobs[1].city, "Dire Dawa");
      assert.equal(capturedPayload.jobs[1].salary_min, 25000);
      assert.equal(capturedPayload.jobs[1].salary_max, null);

      assert.ok(Array.isArray(result.matches));
      assert.equal(result.matches.length, 2);
      assert.ok(result.matches[0].score >= result.matches[1].score);
    }
  } finally {
    aiService.aiClient.post = origPost;
  }
});

test("POST /matches/employee returns top 3 sorted matches including partial scores and normalized payloads", async () => {
  const origFindByUserId = EmployeeProfile.findByUserId;
  const origFindJobs = Match.findNonDismissedActiveJobs;
  const origPost = aiService.aiClient.post;

  let sentPayload = null;

  EmployeeProfile.findByUserId = async () => ({
    user_id: "cand-1",
    location: "Dire Dawa",
    years_experience: "4.0",
    salary_min: "20000",
    salary_max: "35000",
    work_type: "Full-time",
  });

  Match.findNonDismissedActiveJobs = async () => [
    {
      id: "job-1",
      title: "Ward Nurse",
      city: null,
      location: "Dire Dawa",
      salary_min: "18000",
      salary_max: "28000",
      company_name: "Sabian General",
    },
    {
      id: "job-2",
      title: "ICU Nurse",
      city: "Dire Dawa",
      location: "Kezira Road",
      salary_min: "22000",
      salary_max: "38000",
      company_name: "Dilchora Hospital",
    },
    {
      id: "job-3",
      title: "Midwife",
      city: "Addis Ababa",
      location: "Bole",
      salary_min: "15000",
      salary_max: "25000",
      company_name: "Bole Clinic",
    },
    {
      id: "job-4",
      title: "Pharmacist",
      city: "Adama",
      location: "Adama",
      salary_min: "12000",
      salary_max: "19000",
      company_name: "Adama Pharmacy",
    },
  ];

  aiService.aiClient.post = async (_url, payload) => {
    sentPayload = payload;
    // Unsorted AI output using top-level recommendations key and partial scores
    return {
      data: {
        recommendations: [
          { job_id: "job-3", score: 10, breakdown: { location: 0, work_type: 10 } },
          { job_id: "job-2", score: 55, breakdown: { location: 25, salary: 20, work_type: 10 } },
          { job_id: "job-4", score: 5, breakdown: { location: 0 } },
          { job_id: "job-1", score: 35, breakdown: { location: 25, salary: 10 } },
        ],
      },
    };
  };

  try {
    const res = await fetch(`${baseUrl}/matches/employee`, {
      method: "POST",
      headers: { Authorization: `Bearer ${employeeToken("cand-1")}` },
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.length, 3);
    assert.equal(body.data.length, 3);
    assert.deepEqual(
      body.data.map((m) => m.id),
      ["job-2", "job-1", "job-3"],
    );
    assert.equal(body.data[0].company_name, "Dilchora Hospital");
    assert.equal(body.data[1].city, "Dire Dawa");
    assert.equal(typeof sentPayload.preferences.salary_min, "number");
    assert.equal(typeof sentPayload.jobs[0].salary_min, "number");
  } finally {
    EmployeeProfile.findByUserId = origFindByUserId;
    Match.findNonDismissedActiveJobs = origFindJobs;
    aiService.aiClient.post = origPost;
  }
});
