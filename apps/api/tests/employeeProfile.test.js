const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

const fakeProfiles = new Map();

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async (sql, params) => {
      if (sql.startsWith("SELECT * FROM employee_profiles WHERE user_id = $1")) {
        const row = fakeProfiles.get(params[0]);
        return { rows: row ? [row] : [] };
      }
      if (sql.includes("INSERT INTO employee_profiles")) {
        const [
          userId,
          profession,
          highest_qualification,
          clinical_specialty,
          years_experience,
          professional_license,
          certifications,
          location,
          willing_to_relocate,
          work_type,
          preferred_shifts,
          work_mode,
          salary_min,
          salary_max,
          institution_type,
          languages,
          culture,
          health_priorities,
          free_text,
          is_complete,
        ] = params;

        const row = {
          id: "prof-" + userId,
          user_id: userId,
          profession,
          highest_qualification,
          clinical_specialty,
          years_experience,
          professional_license,
          certifications,
          location,
          willing_to_relocate,
          work_type,
          preferred_shifts,
          work_mode,
          salary_min,
          salary_max,
          institution_type,
          languages,
          culture,
          health_priorities,
          free_text,
          is_complete,
        };
        fakeProfiles.set(userId, row);
        return { rows: [row] };
      }
      return { rows: [] };
    },
    pool: {
      connect: async () => ({
        query: async () => ({ rows: [] }),
        release: () => {},
      }),
    },
  },
};

const User = require("../src/repositories/user.repository");
const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

const employeeToken = (id = "emp-user-1") =>
  jwt.sign({ id, email: `${id}@test.et`, role: "EMPLOYEE" }, process.env.JWT_SECRET);

let server;
let baseUrl;

const FULL_VALID_PROFILE = {
  profession: "Registered nurse",
  highestQualification: "BSc Nursing",
  clinicalSpecialty: "Adult intensive care",
  yearsExperience: 5,
  professionalLicense: "Ethiopia RN license · Current",
  certifications: ["ACLS", "BLS"],
  workType: "Full-time",
  preferredShifts: "Day shifts",
  institutionType: "Hospital",
  workMode: "On-site",
  culture: "Collaborative",
  salaryMin: 28000,
  salaryMax: 45000,
  location: "Addis Ababa",
  willingToRelocate: false,
  languages: ["Amharic", "English"],
  healthPriorities: ["Primary Care"],
  freeText: "Experienced ICU nurse.",
};

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("partial save keeps missing fields unchanged, clears explicit null/[] optional fields, and stays incomplete", async () => {
  fakeProfiles.clear();
  const token = employeeToken("user-a");

  // Save initial partial fields including certifications and salaryMax
  const firstRes = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      profession: "Registered nurse",
      certifications: ["ACLS", "BLS"],
      salaryMin: 28000,
      salaryMax: 45000,
      location: "Addis Ababa",
    }),
  });
  const firstBody = await firstRes.json();
  assert.equal(firstRes.status, 200);
  assert.equal(firstBody.data.isComplete, false);
  assert.deepEqual(firstBody.data.certifications, ["ACLS", "BLS"]);
  assert.equal(firstBody.data.salary_max, 45000);

  // Omitting profession/location leaves them unchanged; explicit [] and null clear certifications & salaryMax
  const secondRes = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      certifications: [],
      salaryMax: null,
      workType: "Full-time",
      isComplete: false,
    }),
  });
  const secondBody = await secondRes.json();
  assert.equal(secondRes.status, 200);
  assert.equal(secondBody.data.isComplete, false);
  assert.equal(secondBody.data.profession, "Registered nurse");
  assert.equal(secondBody.data.location, "Addis Ababa");
  assert.equal(secondBody.data.salary_min, 28000);
  assert.equal(secondBody.data.work_type, "Full-time");
  assert.deepEqual(secondBody.data.certifications, []);
  assert.equal(secondBody.data.salary_max, null);

  // GET returns updated profileCompletion and isComplete
  const getRes = await fetch(`${baseUrl}/employees/profile`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const getBody = await getRes.json();
  assert.equal(getRes.status, 200);
  assert.equal(getBody.data.isComplete, false);
  assert.deepEqual(getBody.data.certifications, []);
  assert.equal(getBody.data.salary_max, null);
  assert.equal(getBody.data.profileCompletion, secondBody.data.profileCompletion);
});

test("completed profile stays complete on valid Save & exit, but becomes incomplete if a required field is cleared", async () => {
  fakeProfiles.clear();
  const token = employeeToken("user-complete");

  // Complete profile via final submission
  const completeRes = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ...FULL_VALID_PROFILE, isComplete: true }),
  });
  const completeBody = await completeRes.json();
  assert.equal(completeRes.status, 200);
  assert.equal(completeBody.data.isComplete, true);
  assert.equal(completeBody.data.profileCompletion, 100);

  // Valid "Save & exit" partial edit (updating specialty + clearing optional certifications/salaryMax) keeps isComplete: true
  const saveExitRes = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      clinicalSpecialty: "Emergency medicine",
      certifications: [],
      salaryMax: null,
      isComplete: false,
    }),
  });
  const saveExitBody = await saveExitRes.json();
  assert.equal(saveExitRes.status, 200);
  assert.equal(saveExitBody.data.clinical_specialty, "Emergency medicine");
  assert.deepEqual(saveExitBody.data.certifications, []);
  assert.equal(saveExitBody.data.salary_max, null);
  assert.equal(saveExitBody.data.isComplete, true);

  // Clearing a required field (location: null or profession: "") must mark the profile incomplete
  const clearRequiredRes = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      location: null,
      isComplete: false,
    }),
  });
  const clearRequiredBody = await clearRequiredRes.json();
  assert.equal(clearRequiredRes.status, 200);
  assert.equal(clearRequiredBody.data.location, null);
  assert.equal(clearRequiredBody.data.isComplete, false);
});

test("salary validation rejects <= 0 and salaryMax < salaryMin (both direct and across partial saves)", async () => {
  fakeProfiles.clear();
  const token = employeeToken("user-b");

  const zeroSalary = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ salaryMin: -28000 }),
  });
  assert.equal(zeroSalary.status, 400);

  const invertedSameReq = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ salaryMin: 30000, salaryMax: 20000 }),
  });
  assert.equal(invertedSameReq.status, 400);

  const saveMin = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ salaryMin: 30000 }),
  });
  assert.equal(saveMin.status, 200);

  const badMaxPartial = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ salaryMax: 25000 }),
  });
  assert.equal(badMaxPartial.status, 400);
});

test("final submission (isComplete: true) requires all required fields", async () => {
  fakeProfiles.clear();
  const token = employeeToken("user-c");

  const incompleteFinal = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      profession: "Registered nurse",
      isComplete: true,
    }),
  });
  assert.equal(incompleteFinal.status, 400);
});

test("complete profile with no optional fields (no certifications, salaryMax, culture, freeText) shows 100%", async () => {
  fakeProfiles.clear();
  const token = employeeToken("user-required-only");

  const res = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      ...FULL_VALID_PROFILE,
      certifications: [],
      salaryMax: null,
      culture: null,
      freeText: "",
      isComplete: true,
    }),
  });
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.data.isComplete, true);
  assert.equal(body.data.profileCompletion, 100);
});

test("PUT /employees/profile overwrites snake_case fields and validates snake_case salary range", async () => {
  fakeProfiles.clear();
  const token = employeeToken("user-snake-case");

  // Seed initial completed profile in camelCase
  const initRes = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ...FULL_VALID_PROFILE, isComplete: true }),
  });
  assert.equal(initRes.status, 200);

  // Overwrite with snake_case payload matching PostgreSQL column names
  const updateRes = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      work_type: "Contract",
      work_mode: "Remote",
      salary_min: 32000,
      salary_max: 50000,
      clinical_specialty: "Pediatrics",
      highest_qualification: "MD",
      professional_license: "Ethiopia MD · Active",
      health_priorities: ["Maternal Health", "Mental Health"],
      free_text: "Updated via snake_case payload",
      years_experience: 8,
      preferred_shifts: "Night shifts",
      institution_type: "Public Hospital",
      willing_to_relocate: true,
    }),
  });
  const updateBody = await updateRes.json();
  assert.equal(updateRes.status, 200);
  assert.equal(updateBody.data.work_type, "Contract");
  assert.equal(updateBody.data.work_mode, "Remote");
  assert.equal(updateBody.data.salary_min, 32000);
  assert.equal(updateBody.data.salary_max, 50000);
  assert.equal(updateBody.data.clinical_specialty, "Pediatrics");
  assert.equal(updateBody.data.highest_qualification, "MD");
  assert.equal(updateBody.data.professional_license, "Ethiopia MD · Active");
  assert.deepEqual(updateBody.data.health_priorities, [
    "Maternal Health",
    "Mental Health",
  ]);
  assert.equal(updateBody.data.free_text, "Updated via snake_case payload");
  assert.equal(updateBody.data.years_experience, 8);
  assert.equal(updateBody.data.preferred_shifts, "Night shifts");
  assert.equal(updateBody.data.institution_type, "Public Hospital");
  assert.equal(updateBody.data.willing_to_relocate, true);

  // Validate snake_case salary_max < salary_min rejects with 400
  const badSalaryRes = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ salary_min: 40000, salary_max: 30000 }),
  });
  assert.equal(badSalaryRes.status, 400);

  // Reject unknown healthPriorities values
  const badPrioritiesRes = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      healthPriorities: ["Primary Care", "Personal health note"],
    }),
  });
  assert.equal(badPrioritiesRes.status, 400);
});
