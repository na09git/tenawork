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

const EmployerProfile = require("../src/repositories/employer.repository");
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

test("GET and PUT/PATCH /employers/profile enforce EMPLOYER auth, scoping, and input validation", async () => {
  const origFindByUserId = EmployerProfile.findByUserId;
  const origUpsert = EmployerProfile.upsertByUserId;

  const store = {
    "org-1": {
      id: "prof-org-1",
      user_id: "org-1",
      company_name: "Birhan Medical Center",
      location: "Addis Ababa",
      institution_type: "Hospital",
      verification_status: "verified",
    },
  };

  EmployerProfile.findByUserId = async (userId) => store[userId] || null;
  EmployerProfile.upsertByUserId = async (userId, data) => {
    store[userId] = {
      id: store[userId]?.id || `prof-${userId}`,
      user_id: userId,
      company_name: data.company_name ?? data.companyName,
      location: data.location,
      institution_type: data.institution_type ?? data.institutionType,
      verification_status: store[userId]?.verification_status || "unverified",
    };
    return store[userId];
  };

  try {
    const orgToken = makeToken("org-1", "EMPLOYER");
    const newOrgToken = makeToken("org-empty", "EMPLOYER");
    const employeeToken = makeToken("emp-1", "EMPLOYEE");

    // Unauthenticated
    const unauthGet = await fetch(`${baseUrl}/employers/profile`);
    assert.equal(unauthGet.status, 401);

    // Non-employer forbidden
    const empGet = await fetch(`${baseUrl}/employers/profile`, {
      headers: { Authorization: `Bearer ${employeeToken}` },
    });
    assert.equal(empGet.status, 403);

    const empPut = await fetch(`${baseUrl}/employers/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${employeeToken}`,
      },
      body: JSON.stringify({
        company_name: "Clinics",
        location: "Addis Ababa",
        institution_type: "Clinic",
      }),
    });
    assert.equal(empPut.status, 403);

    // Missing profile returns 404
    const missingGet = await fetch(`${baseUrl}/employers/profile`, {
      headers: { Authorization: `Bearer ${newOrgToken}` },
    });
    assert.equal(missingGet.status, 404);

    // Owned profile returns 200 with consistent shape
    const getRes = await fetch(`${baseUrl}/employers/profile`, {
      headers: { Authorization: `Bearer ${orgToken}` },
    });
    assert.equal(getRes.status, 200);
    const getBody = await getRes.json();
    assert.equal(getBody.success, true);
    assert.equal(getBody.data.company_name, "Birhan Medical Center");
    assert.equal(getBody.data.location, "Addis Ababa");
    assert.equal(getBody.data.institution_type, "Hospital");

    // Validation errors -> 400
    const missingName = await fetch(`${baseUrl}/employers/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${orgToken}`,
      },
      body: JSON.stringify({
        company_name: "   ",
        location: "Addis Ababa",
        institution_type: "Hospital",
      }),
    });
    assert.equal(missingName.status, 400);

    const longName = await fetch(`${baseUrl}/employers/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${orgToken}`,
      },
      body: JSON.stringify({
        company_name: "A".repeat(256),
        location: "Addis Ababa",
        institution_type: "Hospital",
      }),
    });
    assert.equal(longName.status, 400);

    const missingLocation = await fetch(`${baseUrl}/employers/profile`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${orgToken}`,
      },
      body: JSON.stringify({
        company_name: "St. Paul Hospital",
        location: "",
        institution_type: "Public Hospital",
      }),
    });
    assert.equal(missingLocation.status, 400);

    const invalidType = await fetch(`${baseUrl}/employers/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${orgToken}`,
      },
      body: JSON.stringify({
        company_name: "St. Paul Hospital",
        location: "Addis Ababa",
        institution_type: "Diagnostic Lab",
      }),
    });
    assert.equal(invalidType.status, 400);

    // Valid PUT with snake_case and case-insensitive institution_type
    const putRes = await fetch(`${baseUrl}/employers/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${orgToken}`,
      },
      body: JSON.stringify({
        company_name: "  St. Paul Teaching Hospital  ",
        location: "  Addis Ababa  ",
        institution_type: "public hospital",
      }),
    });
    assert.equal(putRes.status, 200);
    const putBody = await putRes.json();
    assert.equal(putBody.success, true);
    assert.equal(putBody.data.company_name, "St. Paul Teaching Hospital");
    assert.equal(putBody.data.location, "Addis Ababa");
    assert.equal(putBody.data.institution_type, "Public Hospital");

    // Valid PATCH with camelCase
    const patchRes = await fetch(`${baseUrl}/employers/profile`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${orgToken}`,
      },
      body: JSON.stringify({
        companyName: "Yekatit 12 Medical College",
        location: "Dire Dawa",
        institutionType: "Hospital",
      }),
    });
    assert.equal(patchRes.status, 200);
    const patchBody = await patchRes.json();
    assert.equal(patchBody.data.company_name, "Yekatit 12 Medical College");
    assert.equal(patchBody.data.location, "Dire Dawa");
    assert.equal(patchBody.data.institution_type, "Hospital");
  } finally {
    EmployerProfile.findByUserId = origFindByUserId;
    EmployerProfile.upsertByUserId = origUpsert;
  }
});
