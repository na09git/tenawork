const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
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

const User = require("../src/repositories/user.repository");
const Verification = require("../src/repositories/verification.repository");
const AuditLog = require("../src/repositories/auditLog.repository");
const Job = require("../src/repositories/job.repository");
const Application = require("../src/repositories/application.repository");
const EmployeeProfile = require("../src/repositories/employeeProfile.repository");
const aiClient = require("../src/services/aiClient");
const { VERIFICATION_UPLOAD_DIR } = require("../src/middleware/uploadVerification");
const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

const makeToken = (id, role) =>
  jwt.sign({ id, email: `${id}@test.et`, role }, process.env.JWT_SECRET);

let server;
let baseUrl;
const createdUploadFiles = [];

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});

test.after(async () => {
  for (const filename of createdUploadFiles) {
    const filePath = path.join(VERIFICATION_UPLOAD_DIR, path.basename(filename));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  await new Promise((resolve) => server.close(resolve));
});

test("Email OTP send & verify flow enforces auth, 6-digit code format, and updates verification state", async () => {
  const origFindById = User.findById;
  const origSetOtp = User.setEmailVerificationOtp;
  const origVerifyOtp = User.verifyEmailWithOtp;

  let storedOtp = null;
  let isVerified = false;
  let canIssueOtp = true;

  User.findById = async (id) => ({
    id,
    email: "nurse@tenawork.et",
    full_name: "Selam Tesfaye",
    role: "EMPLOYEE",
    is_email_verified: isVerified,
  });
  User.setEmailVerificationOtp = async (_id, code) => {
    if (!canIssueOtp) return false;
    storedOtp = code;
    return true;
  };
  User.verifyEmailWithOtp = async (_id, code) => {
    if (code !== storedOtp) return null;
    isVerified = true;
    return {
      id: "emp-u1",
      email: "nurse@tenawork.et",
      full_name: "Selam Tesfaye",
      role: "EMPLOYEE",
      is_email_verified: true,
    };
  };

  try {
    const token = makeToken("emp-u1", "EMPLOYEE");

    const unauthRes = await fetch(`${baseUrl}/auth/send-verification-otp`, {
      method: "POST",
    });
    assert.equal(unauthRes.status, 401);

    const sendRes = await fetch(`${baseUrl}/auth/send-verification-otp`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(sendRes.status, 200);
    assert.match(storedOtp, /^\d{6}$/);

    canIssueOtp = false;
    const resendRes = await fetch(`${baseUrl}/auth/send-verification-otp`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(resendRes.status, 429);
    canIssueOtp = true;

    const badFormatRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ code: "12ab" }),
    });
    assert.equal(badFormatRes.status, 400);

    const wrongCodeRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ code: storedOtp === "000000" ? "111111" : "000000" }),
    });
    assert.equal(wrongCodeRes.status, 400);

    const verifyRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ code: storedOtp }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyBody = await verifyRes.json();
    assert.equal(verifyBody.data.is_email_verified, true);
  } finally {
    User.findById = origFindById;
    User.setEmailVerificationOtp = origSetOtp;
    User.verifyEmailWithOtp = origVerifyOtp;
  }
});

test("Credential submission, file type validation, and admin verification review workflow", async () => {
  const origGetMy = Verification.getMyVerification;
  const origSubmitEmp = Verification.submitEmployeeVerification;
  const origSubmitOrg = Verification.submitEmployerVerification;
  const origListAdmin = Verification.listForAdmin;
  const origFindProfile = Verification.findProfileByRoleAndId;
  const origReview = Verification.reviewProfileVerification;
  const origFindAdminAuth = User.findAdminAuthById;
  const origInsertAudit = AuditLog.insertAuditLog;

  User.findAdminAuthById = async (id) =>
    id === "adm-1"
      ? { id: "adm-1", email: "adm@tenawork.et", role: "ADMIN", admin_role: "credentialing_reviewer" }
      : null;
  AuditLog.insertAuditLog = async (entry) => ({ id: "audit-1", ...entry });

  const state = {
    EMPLOYEE: {
      user_id: "emp-u1",
      profile_id: "prof-emp-1",
      role: "EMPLOYEE",
      is_email_verified: true,
      verification_status: "unverified",
      license_number: null,
      license_expiry_date: null,
      license_document_url: null,
      degree_document_url: null,
      verification_notes: null,
    },
    EMPLOYER: {
      user_id: "org-u1",
      profile_id: "prof-org-1",
      role: "EMPLOYER",
      is_email_verified: true,
      verification_status: "unverified",
      facility_license_number: null,
      tin_number: null,
      license_document_url: null,
      verification_notes: null,
    },
  };

  Verification.getMyVerification = async (_userId, role) => state[role] || null;
  Verification.submitEmployeeVerification = async (_userId, payload) => {
    if (payload.licenseDocumentUrl) createdUploadFiles.push(payload.licenseDocumentUrl);
    if (payload.degreeDocumentUrl) createdUploadFiles.push(payload.degreeDocumentUrl);
    Object.assign(state.EMPLOYEE, {
      verification_status: "submitted",
      license_number: payload.licenseNumber,
      license_expiry_date: payload.licenseExpiryDate,
      license_document_url: payload.licenseDocumentUrl || state.EMPLOYEE.license_document_url,
      degree_document_url: payload.degreeDocumentUrl || state.EMPLOYEE.degree_document_url,
      verification_notes: null,
    });
    return state.EMPLOYEE;
  };
  Verification.submitEmployerVerification = async (_userId, payload) => {
    if (payload.licenseDocumentUrl) createdUploadFiles.push(payload.licenseDocumentUrl);
    Object.assign(state.EMPLOYER, {
      verification_status: "submitted",
      facility_license_number: payload.facilityLicenseNumber,
      tin_number: payload.tinNumber,
      license_document_url: payload.licenseDocumentUrl || state.EMPLOYER.license_document_url,
      verification_notes: null,
    });
    return state.EMPLOYER;
  };
  Verification.listForAdmin = async () => [
    {
      profileId: "prof-emp-1",
      userId: "emp-u1",
      role: "EMPLOYEE",
      verificationStatus: state.EMPLOYEE.verification_status,
      licenseNumber: state.EMPLOYEE.license_number,
      hasLicenseDocument: Boolean(state.EMPLOYEE.license_document_url),
    },
  ];
  Verification.findProfileByRoleAndId = async (role, profileId) => {
    if (profileId === "missing-id") return null;
    return { ...(state[role] || {}) };
  };
  Verification.claimVerification = async ({ role, profileId }) => {
    if (profileId === "missing-id") return { notFound: true };
    const previous = { ...state[role] };
    state[role].verification_status = "in_review";
    return { previous, updated: { ...state[role] }, transitionedFromSubmitted: true };
  };
  Verification.reviewProfileVerification = async ({ role, profileId, action, notes }) => {
    if (profileId === "missing-id") return { notFound: true };
    const previous = { ...state[role] };
    const nextStatus = action === "approve" ? "approved" : "rejected";
    state[role].verification_status = nextStatus;
    state[role].verification_notes = action === "reject" ? notes : null;
    return {
      previous,
      updated: { ...state[role] },
      nextStatus,
      reasonCode: null,
      feedbackMessage: state[role].verification_notes,
    };
  };

  try {
    const empToken = makeToken("emp-u1", "EMPLOYEE");
    const orgToken = makeToken("org-u1", "EMPLOYER");
    const adminToken = makeToken("adm-1", "ADMIN");

    // Reject invalid file extension/mimetype
    const badForm = new FormData();
    badForm.append("license_number", "EFDA-1234");
    badForm.append("license_expiry_date", "2028-01-15");
    badForm.append(
      "license_document",
      new Blob(["plain text"], { type: "text/plain" }),
      "bad.txt",
    );
    const badUploadRes = await fetch(`${baseUrl}/verifications/submit`, {
      method: "POST",
      headers: { Authorization: `Bearer ${empToken}` },
      body: badForm,
    });
    assert.equal(badUploadRes.status, 400);

    // Valid employee multipart upload (PDF)
    const empForm = new FormData();
    empForm.append("license_number", "EFDA-ET-9921");
    empForm.append("license_expiry_date", "2028-06-30");
    empForm.append(
      "license_document",
      new Blob(["%PDF-1.4 fake"], { type: "application/pdf" }),
      "license.pdf",
    );
    const empUploadRes = await fetch(`${baseUrl}/verifications/submit`, {
      method: "POST",
      headers: { Authorization: `Bearer ${empToken}` },
      body: empForm,
    });
    assert.equal(empUploadRes.status, 200);
    const empBody = await empUploadRes.json();
    assert.equal(empBody.data.verification_status, "submitted");
    assert.match(empBody.data.license_document_url, /^\/uploads\/verifications\//);

    // Valid employer upload (PNG)
    const orgForm = new FormData();
    orgForm.append("facility_license_number", "AAHB-FAC-441");
    orgForm.append("tin_number", "0019283746");
    orgForm.append(
      "license_document",
      new Blob(["fakepng"], { type: "image/png" }),
      "facility.png",
    );
    const orgUploadRes = await fetch(`${baseUrl}/verifications/submit`, {
      method: "POST",
      headers: { Authorization: `Bearer ${orgToken}` },
      body: orgForm,
    });
    assert.equal(orgUploadRes.status, 200);
    const orgBody = await orgUploadRes.json();
    assert.equal(orgBody.data.verification_status, "submitted");

    // Non-admin blocked from /admin/verifications
    const empAdminRes = await fetch(`${baseUrl}/admin/verifications`, {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    assert.equal(empAdminRes.status, 403);

    const orgAdminRes = await fetch(`${baseUrl}/admin/verifications`, {
      headers: { Authorization: `Bearer ${orgToken}` },
    });
    assert.equal(orgAdminRes.status, 403);

    // Admin lists queue
    const listRes = await fetch(`${baseUrl}/admin/verifications?status=submitted&role=ALL`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.data.length, 1);

    // Reject requires notes
    const rejectNoNotes = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-emp-1`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ action: "reject" }),
      },
    );
    assert.equal(rejectNoNotes.status, 400);

    // Reject with reason
    const rejectRes = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-emp-1`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ action: "reject", notes: "Blurry scan" }),
      },
    );
    assert.equal(rejectRes.status, 200);
    assert.equal(state.EMPLOYEE.verification_status, "rejected");
    assert.equal(state.EMPLOYEE.verification_notes, "Blurry scan");

    // Approve
    const approveRes = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-emp-1`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ action: "approve" }),
      },
    );
    assert.equal(approveRes.status, 200);
    assert.equal(state.EMPLOYEE.verification_status, "approved");
  } finally {
    User.findAdminAuthById = origFindAdminAuth;
    AuditLog.insertAuditLog = origInsertAudit;
    Verification.getMyVerification = origGetMy;
    Verification.submitEmployeeVerification = origSubmitEmp;
    Verification.submitEmployerVerification = origSubmitOrg;
    Verification.listForAdmin = origListAdmin;
    Verification.findProfileByRoleAndId = origFindProfile;
    Verification.reviewProfileVerification = origReview;
  }
});

test("Existing job, applicant, and employer match endpoints return verification_status", async () => {
  const origFindAllActive = Job.findAllActive;
  const origFindActiveById = Job.findActiveById;
  const origJobFindById = Job.findById;
  const origAppFindByJobId = Application.findByJobId;
  const origAppIds = Application.findApplicantIdsByJobId;
  const origFindAllWithUsers = EmployeeProfile.findAllWithUsers;
  const origMatchEmployer = aiClient.matchEmployer;

  Job.findAllActive = async () => ({
    jobs: [
      {
        id: "j1",
        title: "ICU Nurse",
        company_name: "Black Lion Hospital",
        verification_status: "verified",
      },
    ],
    pagination: { page: 1, limit: 10, total: 1, pages: 1 },
  });
  Job.findActiveById = async () => ({
    id: "j1",
    title: "ICU Nurse",
    company_name: "Black Lion Hospital",
    verification_status: "verified",
  });
  Job.findById = async () => ({
    id: "j1",
    employer_id: "org-1",
    is_active: true,
    title: "ICU Nurse",
  });
  Application.findByJobId = async () => [
    {
      id: "app-1",
      job_id: "j1",
      professional_id: "cand-1",
      applicant_name: "Selam Tesfaye",
      applicant_email: "selam@et.org",
      applicant_verification_status: "verified",
      status: "PENDING",
      applied_at: new Date().toISOString(),
    },
  ];
  Application.findApplicantIdsByJobId = async () => ["cand-1"];
  EmployeeProfile.findAllWithUsers = async () => [
    {
      user_id: "cand-1",
      full_name: "Selam Tesfaye",
      email: "selam@et.org",
      verification_status: "verified",
      health_priorities: [],
    },
  ];
  aiClient.matchEmployer = async () => ({
    matches: [{ candidate_id: "cand-1", score: 88, breakdown: { location: 25 } }],
  });

  try {
    const empToken = makeToken("org-1", "EMPLOYER");

    const jobsRes = await fetch(`${baseUrl}/jobs`);
    assert.equal(jobsRes.status, 200);
    const jobsBody = await jobsRes.json();
    assert.equal(jobsBody.data[0].verification_status, "verified");

    const jobRes = await fetch(`${baseUrl}/jobs/j1`);
    assert.equal(jobRes.status, 200);
    const jobBody = await jobRes.json();
    assert.equal(jobBody.data.verification_status, "verified");

    const appsRes = await fetch(`${baseUrl}/jobs/j1/applications`, {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    assert.equal(appsRes.status, 200);
    const appsBody = await appsRes.json();
    assert.equal(appsBody.data[0].verification_status, "verified");

    const matchRes = await fetch(`${baseUrl}/matches/employer`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${empToken}`,
      },
      body: JSON.stringify({ jobId: "j1" }),
    });
    assert.equal(matchRes.status, 200);
    const matchBody = await matchRes.json();
    assert.equal(matchBody.data[0].verification_status, "verified");
  } finally {
    Job.findAllActive = origFindAllActive;
    Job.findActiveById = origFindActiveById;
    Job.findById = origJobFindById;
    Application.findByJobId = origAppFindByJobId;
    Application.findApplicantIdsByJobId = origAppIds;
    EmployeeProfile.findAllWithUsers = origFindAllWithUsers;
    aiClient.matchEmployer = origMatchEmployer;
  }
});
