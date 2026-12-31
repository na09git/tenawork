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

const Conversation = require("../src/repositories/conversation.repository");
const EmployeeProfile = require("../src/repositories/employeeProfile.repository");
const Application = require("../src/repositories/application.repository");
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

test("GET /conversations hides unapplied candidate email and shows users.full_name instead of email prefixes", async () => {
  const origFindAllByUser = Conversation.findAllByUser;
  const origFindById = Conversation.findById;
  const origFindMessagesPaginated = Conversation.findMessagesPaginated;

  Conversation.findAllByUser = async () => [
    {
      id: "conv-unapplied",
      job_id: "job-1",
      employer_id: "emp-1",
      candidate_id: "cand-1",
      other_id: "cand-1",
      other_full_name: "Selam Tesfaye",
      other_role: "EMPLOYEE",
      other_email: "selam.private@hospital.et",
      candidate_has_applied: false,
      job_title: "ICU Nurse",
      last_message_body: "Hello",
      last_message_role: "employer",
      unread_count: "0",
    },
    {
      id: "conv-applied",
      job_id: "job-2",
      employer_id: "emp-1",
      candidate_id: "cand-2",
      other_id: "cand-2",
      other_full_name: "Dawit Bekele",
      other_role: "EMPLOYEE",
      other_email: "dawit.applied@hospital.et",
      candidate_has_applied: true,
      job_title: "ER Physician",
      last_message_body: "I applied",
      last_message_role: "candidate",
      unread_count: "1",
    },
  ];

  Conversation.findById = async () => ({
    id: "conv-unapplied",
    employer_id: "emp-1",
    candidate_id: "cand-1",
  });

  Conversation.findMessagesPaginated = async () => ({
    rows: [
      {
        id: "m1",
        conversation_id: "conv-unapplied",
        sender_id: "cand-1",
        sender_role: "candidate",
        sender_full_name: "Selam Tesfaye",
        sender_email: "selam.private@hospital.et",
        body: "Thank you for reaching out",
        read_at: null,
        created_at: "2026-12-10T10:00:00.000Z",
      },
      {
        id: "m2",
        conversation_id: "conv-unapplied",
        sender_id: "emp-1",
        sender_role: "employer",
        sender_full_name: null,
        sender_email: "admin.prefix@hospital.et",
        body: "Welcome",
        read_at: null,
        created_at: "2026-12-10T10:01:00.000Z",
      },
    ],
    total: 2,
  });

  try {
    const convRes = await fetch(`${baseUrl}/conversations`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    assert.equal(convRes.status, 200);
    const convBody = await convRes.json();

    assert.equal(convBody.data[0].otherParticipant.displayName, "Selam Tesfaye");
    assert.equal("email" in convBody.data[0].otherParticipant, false);

    assert.equal(convBody.data[1].otherParticipant.displayName, "Dawit Bekele");
    assert.equal(convBody.data[1].otherParticipant.email, "dawit.applied@hospital.et");

    const msgRes = await fetch(`${baseUrl}/conversations/conv-unapplied/messages`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    assert.equal(msgRes.status, 200);
    const msgBody = await msgRes.json();

    assert.equal(msgBody.data[0].senderName, "Selam Tesfaye");
    assert.equal("senderEmail" in msgBody.data[0], false);
    assert.equal(msgBody.data[1].senderName, "Healthcare employer");
  } finally {
    Conversation.findAllByUser = origFindAllByUser;
    Conversation.findById = origFindById;
    Conversation.findMessagesPaginated = origFindMessagesPaginated;
  }
});

test("GET /employers/candidates/:id enforces EMPLOYER role, 404s invalid/incomplete/non-employee, and redacts sensitive fields", async () => {
  const origFindCandidate = EmployeeProfile.findCompleteCandidateById;
  const origHasApplied = Application.hasCandidateAppliedToEmployer;

  EmployeeProfile.findCompleteCandidateById = async (id) => {
    if (id === "cand-complete") {
      return {
        user_id: "cand-complete",
        user_role: "EMPLOYEE",
        full_name: "Selam Tesfaye",
        email: "selam@hospital.et",
        phone: "+251911000000",
        professional_license: "ETH-RN-99999",
        has_license: true,
        profession: "Registered nurse",
        clinical_specialty: "Adult intensive care",
        highest_qualification: "BSc Nursing",
        years_experience: "5.0",
        certifications: ["ACLS", "BLS"],
        location: "Addis Ababa",
        willing_to_relocate: false,
        work_type: "Full-time",
        preferred_shifts: "Day shifts",
        work_mode: "On-site",
        institution_type: "Hospital",
        salary_min: "28000",
        salary_max: "40000",
        languages: ["Amharic", "English"],
        culture: "Collaborative",
        health_priorities: ["primary care", "Injected Freeform", "Critical Care"],
        free_text: "ICU specialist nurse.",
        is_complete: true,
      };
    }
    if (id === "cand-incomplete") {
      return { user_id: "cand-incomplete", user_role: "EMPLOYEE", is_complete: false };
    }
    if (id === "emp-other") {
      return { user_id: "emp-other", user_role: "EMPLOYER", is_complete: true };
    }
    return null;
  };

  let applied = false;
  Application.hasCandidateAppliedToEmployer = async () => applied;

  try {
    // 1. Auth & role checks
    const unauth = await fetch(`${baseUrl}/employers/candidates/cand-complete`);
    assert.equal(unauth.status, 401);

    const proForbidden = await fetch(`${baseUrl}/employers/candidates/cand-complete`, {
      headers: { Authorization: `Bearer ${makeToken("cand-1", "EMPLOYEE")}` },
    });
    assert.equal(proForbidden.status, 403);

    // 2. 404 for missing, incomplete, and non-employee profiles
    for (const badId of ["missing-id", "cand-incomplete", "emp-other"]) {
      const res = await fetch(`${baseUrl}/employers/candidates/${badId}`, {
        headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
      });
      assert.equal(res.status, 404, `Expected 404 for ${badId}`);
    }

    // 3. Complete candidate who has NOT applied -> no email, no license number, no phone, filtered health_priorities
    applied = false;
    const unappliedRes = await fetch(`${baseUrl}/employers/candidates/cand-complete`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    assert.equal(unappliedRes.status, 200);
    const unappliedBody = await unappliedRes.json();
    const d1 = unappliedBody.data;
    assert.equal(d1.name, "Selam Tesfaye");
    assert.equal(d1.has_applied, false);
    assert.equal("email" in d1, false);
    assert.equal("professional_license" in d1, false);
    assert.equal("phone" in d1, false);
    assert.equal("is_complete" in d1, false);
    assert.equal(d1.has_license, true);
    assert.equal(d1.years_experience, 5);
    assert.equal(d1.salary_min, 28000);
    assert.deepEqual(d1.certifications, ["ACLS", "BLS"]);
    assert.deepEqual(d1.health_priorities, ["Primary Care", "Critical Care"]);

    // 4. Complete candidate who HAS applied -> includes email, still omits license number & phone
    applied = true;
    const appliedRes = await fetch(`${baseUrl}/employers/candidates/cand-complete`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    assert.equal(appliedRes.status, 200);
    const appliedBody = await appliedRes.json();
    assert.equal(appliedBody.data.has_applied, true);
    assert.equal(appliedBody.data.email, "selam@hospital.et");
    assert.equal("professional_license" in appliedBody.data, false);
    assert.equal("phone" in appliedBody.data, false);
  } finally {
    EmployeeProfile.findCompleteCandidateById = origFindCandidate;
    Application.hasCandidateAppliedToEmployer = origHasApplied;
  }
});
