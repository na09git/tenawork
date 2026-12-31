const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

const taxonomyRows = [
  {
    id: "spec-1",
    category: "specialty",
    name: "Adult intensive care",
    synonyms: ["ICU", "Adult ICU"],
    status: "active",
    merged_into_id: null,
  },
  {
    id: "spec-merged",
    category: "specialty",
    name: "Critical Care Unit",
    synonyms: ["CCU"],
    status: "merged",
    merged_into_id: "spec-1",
  },
  {
    id: "spec-dep",
    category: "specialty",
    name: "Legacy Ward Nursing",
    synonyms: [],
    status: "deprecated",
    merged_into_id: null,
  },
  {
    id: "lic-1",
    category: "license_type",
    name: "Ethiopia RN license · Current",
    synonyms: ["RN", "Registered Nurse License"],
    status: "active",
    merged_into_id: null,
  },
  {
    id: "lang-1",
    category: "language",
    name: "Oromo",
    synonyms: ["Afaan Oromo", "Oromiffa"],
    status: "active",
    merged_into_id: null,
  },
  {
    id: "lang-2",
    category: "language",
    name: "English",
    synonyms: ["en"],
    status: "active",
    merged_into_id: null,
  },
  {
    id: "lang-merged",
    category: "language",
    name: "Oromigna",
    synonyms: [],
    status: "merged",
    merged_into_id: "lang-1",
  },
];

let savedProfileParams = null;
let savedJobCreateParams = null;
let savedJobUpdateParams = null;

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async (sql, params) => {
      const s = String(sql);
      if (s.includes("FROM taxonomy_terms")) {
        return { rows: taxonomyRows };
      }
      if (s.includes("SELECT * FROM employee_profiles WHERE user_id = $1")) {
        return { rows: [] };
      }
      if (s.includes("INSERT INTO employee_profiles")) {
        savedProfileParams = params;
        return {
          rows: [
            {
              id: "prof-1",
              user_id: params[0],
              profession: params[1],
              highest_qualification: params[2],
              clinical_specialty: params[3],
              years_experience: params[4],
              professional_license: params[5],
              certifications: params[6],
              location: params[7],
              willing_to_relocate: params[8],
              work_type: params[9],
              preferred_shifts: params[10],
              work_mode: params[11],
              salary_min: params[12],
              salary_max: params[13],
              institution_type: params[14],
              languages: params[15],
              culture: params[16],
              health_priorities: params[17],
              free_text: params[18],
              is_complete: params[19],
            },
          ],
        };
      }
      if (s.includes("INSERT INTO jobs")) {
        savedJobCreateParams = params;
        return {
          rows: [
            {
              id: "job-1",
              employer_id: params[0],
              title: params[1],
              languages: params[11],
            },
          ],
        };
      }
      if (s.includes("SELECT * FROM jobs WHERE id = $1")) {
        return {
          rows: [
            {
              id: params[0],
              employer_id: "org-1",
              salary_min: 10000,
              salary_max: 20000,
              is_active: true,
            },
          ],
        };
      }
      if (s.includes("UPDATE jobs")) {
        savedJobUpdateParams = params;
        return {
          rows: [
            {
              id: params.at(-1),
              employer_id: "org-1",
              languages: params[0],
            },
          ],
        };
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

const {
  normalizeTaxonomyValues,
} = require("../src/services/taxonomyNormalization.service");
const User = require("../src/repositories/user.repository");
const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

const makeToken = (id, role) =>
  jwt.sign({ id, email: `${id}@test.et`, role }, process.env.JWT_SECRET, {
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

test("normalizeTaxonomyValues resolves synonyms and merged terms, trims case/whitespace, de-duplicates languages, and preserves unknown/deprecated values", async () => {
  const res = await normalizeTaxonomyValues({
    specialty: "  icu ",
    licenseType: "  rn ",
    languages: ["Oromo", " afaan oromo ", "Oromigna", "  EN ", "english", "Custom Dialect"],
  });

  assert.equal(res.specialty, "Adult intensive care");
  assert.equal(res.licenseType, "Ethiopia RN license · Current");
  assert.deepEqual(res.languages, ["Oromo", "English", "Custom Dialect"]);

  // Merged term resolves directly to active target
  const mergedRes = await normalizeTaxonomyValues({
    specialty: " critical care unit ",
  });
  assert.equal(mergedRes.specialty, "Adult intensive care");

  // Deprecated and unknown terms remain untouched (not rejected or erased)
  const legacyRes = await normalizeTaxonomyValues({
    specialty: "  Legacy Ward Nursing ",
    licenseType: "Unknown Legacy Cert",
  });
  assert.equal(legacyRes.specialty, "Legacy Ward Nursing");
  assert.equal(legacyRes.licenseType, "Unknown Legacy Cert");
});

test("PUT /employees/profile normalizes specialty, license, and de-duplicates languages while keeping deprecated values saveable", async () => {
  savedProfileParams = null;

  const res = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${makeToken("emp-1", "EMPLOYEE")}`,
    },
    body: JSON.stringify({
      clinicalSpecialty: "  ccu ",
      professionalLicense: "registered nurse license",
      languages: ["  Afaan Oromo ", "Oromigna", "en", "ENGLISH"],
    }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.clinical_specialty, "Adult intensive care");
  assert.equal(body.data.professional_license, "Ethiopia RN license · Current");
  assert.deepEqual(body.data.languages, ["Oromo", "English"]);

  // Deprecated specialty does not fail save
  const depRes = await fetch(`${baseUrl}/employees/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${makeToken("emp-1", "EMPLOYEE")}`,
    },
    body: JSON.stringify({
      clinicalSpecialty: "Legacy Ward Nursing",
    }),
  });
  assert.equal(depRes.status, 200);
  const depBody = await depRes.json();
  assert.equal(depBody.data.clinical_specialty, "Legacy Ward Nursing");
});

test("POST /jobs and PUT /jobs/:id normalize and de-duplicate job languages via shared helper", async () => {
  savedJobCreateParams = null;
  savedJobUpdateParams = null;
  const orgToken = makeToken("org-1", "EMPLOYER");

  const createRes = await fetch(`${baseUrl}/jobs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${orgToken}`,
    },
    body: JSON.stringify({
      title: "ICU Nurse",
      location: "Addis Ababa",
      city: "Addis Ababa",
      institutionType: "Hospital",
      workType: "Full-time",
      workMode: "On-site",
      salaryMin: 15000,
      salaryMax: 25000,
      languages: ["oromigna", "  afaan oromo ", "en", "English", "Rare Local"],
      description: "ICU role",
    }),
  });
  assert.equal(createRes.status, 201);
  const createJson = await createRes.json();
  assert.deepEqual(createJson.data.languages, ["Oromo", "English", "Rare Local"]);

  const updateRes = await fetch(`${baseUrl}/jobs/job-1`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${orgToken}`,
    },
    body: JSON.stringify({
      languages: ["  EN ", "oromo", "Oromigna"],
    }),
  });
  assert.equal(updateRes.status, 200);
  const updateJson = await updateRes.json();
  assert.deepEqual(updateJson.data.languages, ["English", "Oromo"]);
});
