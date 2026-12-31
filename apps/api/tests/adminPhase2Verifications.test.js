const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

const mockClient = {
  query: async () => ({ rows: [] }),
  release: () => {},
};

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async () => ({ rows: [] }),
    pool: {
      connect: async () => mockClient,
    },
  },
};

const {
  REJECTION_REASON_CODES,
  buildClinicianFeedbackMessage,
  canTransitionStatus,
  computeExpiryInfo,
  computeSlaInfo,
  isClaimActive,
} = require("../src/constants/verificationWorkflow");
const {
  createSignedDocumentUrl,
  verifySignedDocumentRequest,
} = require("../src/utils/signedDocumentUrl");
const { VERIFICATION_UPLOAD_DIR } = require("../src/middleware/uploadVerification");
const User = require("../src/repositories/user.repository");
const AuditLog = require("../src/repositories/auditLog.repository");
const Notification = require("../src/repositories/notification.repository");
const Verification = require("../src/repositories/verification.repository");
const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

const makeToken = (id, role = "ADMIN") =>
  jwt.sign({ id, email: `${id}@tenawork.et`, role }, process.env.JWT_SECRET);

let server;
let baseUrl;
const tempFiles = [];

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});

test.after(async () => {
  for (const filePath of tempFiles) {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  await new Promise((resolve) => server.close(resolve));
});

test("State machine enforces valid transitions and blocks skipping in_review", () => {
  assert.equal(canTransitionStatus("submitted", "in_review"), true);
  assert.equal(canTransitionStatus("submitted", "approved"), false);
  assert.equal(canTransitionStatus("in_review", "approved"), true);
  assert.equal(canTransitionStatus("in_review", "rejected"), true);
  assert.equal(canTransitionStatus("in_review", "needs_more_info"), true);
  assert.equal(canTransitionStatus("approved", "expired"), true);
  assert.equal(canTransitionStatus("rejected", "submitted"), true);
  assert.equal(canTransitionStatus("needs_more_info", "submitted"), true);
  assert.equal(canTransitionStatus("expired", "submitted"), true);
  assert.equal(canTransitionStatus("rejected", "approved"), false);
});

test("SLA and expiry helpers flag >24h breach, expiring soon (<=30d), and expired dates", () => {
  const now = new Date("2026-12-15T12:00:00Z");
  const breached = computeSlaInfo("2026-12-14T10:00:00Z", "submitted", now);
  assert.equal(breached.slaBreached, true);
  assert.equal(breached.slaAgeHours, 26);

  const within = computeSlaInfo("2026-12-15T06:00:00Z", "in_review", now);
  assert.equal(within.slaBreached, false);

  const soon = computeExpiryInfo("2026-12-25", now);
  assert.equal(soon.isExpiringSoon, true);
  assert.equal(soon.isExpired, false);

  const past = computeExpiryInfo("2026-12-01", now);
  assert.equal(past.isExpired, true);
  assert.equal(past.isExpiringSoon, false);

  assert.equal(
    isClaimActive({
      claimed_by_admin_id: "a1",
      claim_expires_at: "2026-12-15T12:10:00Z",
    }, now),
    true,
  );
  assert.equal(
    isClaimActive({
      claimed_by_admin_id: "a1",
      claim_expires_at: "2026-12-15T11:59:00Z",
    }, now),
    false,
  );
});

test("Signed document URLs reject tampering/expiry, enforce verifications:documents permission, audit views, and block static /uploads", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origFindProfile = Verification.findProfileByRoleAndId;
  const origInsertAudit = AuditLog.insertAuditLog;

  const filename = `phase2-test-${Date.now()}.pdf`;
  const fullPath = path.join(VERIFICATION_UPLOAD_DIR, filename);
  fs.writeFileSync(fullPath, "%PDF-1.4\n%Phase2SignedDocTest");
  tempFiles.push(fullPath);

  const audits = [];
  AuditLog.insertAuditLog = async (entry) => {
    audits.push(entry);
    return { id: "aud-doc", ...entry };
  };
  Verification.findProfileByRoleAndId = async () => ({
    id: "prof-1",
    user_id: "emp-1",
    license_document_url: `/uploads/verifications/${filename}`,
    degree_document_url: null,
  });

  try {
    // Public static /uploads access is blocked
    const staticAttempt = await fetch(
      `${baseUrl.replace("/api/v1", "")}/uploads/verifications/${filename}`,
    );
    assert.equal(staticAttempt.status, 404);

    // Support admin without verifications:documents gets 403
    User.findAdminAuthById = async () => ({
      id: "sup-1",
      email: "sup@tenawork.et",
      role: "ADMIN",
      admin_role: "support",
    });
    const deniedUrlRes = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-1/documents/license/signed-url`,
      { headers: { Authorization: `Bearer ${makeToken("sup-1")}` } },
    );
    assert.equal(deniedUrlRes.status, 403);

    // Credentialing reviewer obtains signed URL and audit log is recorded
    User.findAdminAuthById = async () => ({
      id: "rev-1",
      email: "rev@tenawork.et",
      role: "ADMIN",
      admin_role: "credentialing_reviewer",
    });
    const signedRes = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-1/documents/license/signed-url`,
      { headers: { Authorization: `Bearer ${makeToken("rev-1")}` } },
    );
    assert.equal(signedRes.status, 200);
    const signedJson = await signedRes.json();
    assert.match(signedJson.data.url, /^\/api\/v1\/verifications\/documents\/EMPLOYEE\/prof-1\/license\?/);
    assert.equal(audits.at(-1).action, "verification.document_viewed");
    assert.equal(audits.at(-1).reason, null);

    // Fetch document with valid signed URL -> 200 PDF
    const docRes = await fetch(
      `${baseUrl.replace("/api/v1", "")}${signedJson.data.url}`,
    );
    assert.equal(docRes.status, 200);
    assert.equal(docRes.headers.get("content-type"), "application/pdf");

    // Tampered signature rejected with 403
    const tamperedRes = await fetch(
      `${baseUrl.replace("/api/v1", "")}${signedJson.data.url}tamper`,
    );
    assert.equal(tamperedRes.status, 403);

    // Expired signature check rejects
    const expiredSigned = createSignedDocumentUrl({
      role: "EMPLOYEE",
      profileId: "prof-1",
      docType: "license",
      storedUrl: `/uploads/verifications/${filename}`,
      ttlSeconds: -10,
    });
    const expUrl = new URL(`http://localhost${expiredSigned.url}`);
    const verifyExpired = verifySignedDocumentRequest({
      role: "EMPLOYEE",
      profileId: "prof-1",
      docType: "license",
      storedUrl: `/uploads/verifications/${filename}`,
      expires: expUrl.searchParams.get("expires"),
      sig: expUrl.searchParams.get("sig"),
    });
    assert.equal(verifyExpired.valid, false);
    assert.equal(verifyExpired.reason, "expired");
  } finally {
    User.findAdminAuthById = origFindAdmin;
    Verification.findProfileByRoleAndId = origFindProfile;
    AuditLog.insertAuditLog = origInsertAudit;
  }
});

test("Claim lock, structured rejection/request_more_info codes, and notifications work end-to-end", async () => {
  const origFindAdmin = User.findAdminAuthById;
  const origClaim = Verification.claimVerification;
  const origReview = Verification.reviewProfileVerification;
  const origInsertAudit = AuditLog.insertAuditLog;
  const origCreateNotif = Notification.createNotification;

  const notifs = [];
  Notification.createNotification = async (payload) => {
    const row = { id: `notif-${notifs.length + 1}`, ...payload, is_read: false };
    notifs.push(row);
    return row;
  };
  AuditLog.insertAuditLog = async (entry) => ({ id: "aud-1", ...entry });

  let currentStatus = "submitted";
  let currentClaimer = null;

  Verification.claimVerification = async ({ adminUser }) => {
    if (currentClaimer && currentClaimer !== adminUser.id) {
      return { conflict: "Verification is currently claimed by another reviewer" };
    }
    const previous = { verification_status: currentStatus, user_id: "emp-u1" };
    currentStatus = "in_review";
    currentClaimer = adminUser.id;
    return {
      previous,
      updated: { id: "prof-1", user_id: "emp-u1", verification_status: "in_review" },
      transitionedFromSubmitted: true,
    };
  };

  Verification.reviewProfileVerification = async ({ action, reasonCode, notes }) => {
    if (currentStatus !== "in_review") {
      return { invalidTransition: `Cannot decide from ${currentStatus}` };
    }
    const feedback = buildClinicianFeedbackMessage({ action, reasonCode, notes });
    const nextStatus = action === "request_more_info" ? "needs_more_info" : action === "reject" ? "rejected" : "approved";
    const previous = { id: "prof-1", user_id: "emp-u1", verification_status: currentStatus };
    currentStatus = nextStatus;
    currentClaimer = null;
    return {
      previous,
      updated: {
        id: "prof-1",
        user_id: "emp-u1",
        verification_status: nextStatus,
        rejection_reason_code: reasonCode,
        verification_notes: feedback,
      },
      nextStatus,
      reasonCode,
      feedbackMessage: feedback,
    };
  };

  try {
    User.findAdminAuthById = async (id) => ({
      id,
      email: `${id}@tenawork.et`,
      role: "ADMIN",
      admin_role: "credentialing_reviewer",
    });

    // Cannot reject while status is still 'submitted' (must claim first)
    const skipClaimRes = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-1`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${makeToken("rev-1")}`,
        },
        body: JSON.stringify({
          action: "reject",
          reasonCode: "BLURRY_OR_UNREADABLE",
        }),
      },
    );
    assert.equal(skipClaimRes.status, 409);

    // Reviewer 1 claims item -> moves to in_review & notifies clinician
    const claimRes = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-1/claim`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${makeToken("rev-1")}` },
      },
    );
    assert.equal(claimRes.status, 200);
    assert.equal(notifs.at(-1).type, "verification_in_review");

    // Reviewer 2 cannot claim locked item -> 409
    const conflictClaim = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-1/claim`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${makeToken("rev-2")}` },
      },
    );
    assert.equal(conflictClaim.status, 409);

    // Reviewer 1 requests more info with structured reason code
    const moreInfoRes = await fetch(
      `${baseUrl}/admin/verifications/EMPLOYEE/prof-1`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${makeToken("rev-1")}`,
        },
        body: JSON.stringify({
          action: "request_more_info",
          reasonCode: "MISSING_STAMP_OR_SIGNATURE",
          notes: "Back side stamp needed",
        }),
      },
    );
    assert.equal(moreInfoRes.status, 200);
    const moreInfoJson = await moreInfoRes.json();
    assert.equal(moreInfoJson.data.verification_status, "needs_more_info");
    assert.match(
      moreInfoJson.data.verification_notes,
      new RegExp(REJECTION_REASON_CODES.MISSING_STAMP_OR_SIGNATURE.message),
    );
    assert.equal(notifs.at(-1).type, "verification_needs_more_info");
  } finally {
    User.findAdminAuthById = origFindAdmin;
    Verification.claimVerification = origClaim;
    Verification.reviewProfileVerification = origReview;
    AuditLog.insertAuditLog = origInsertAudit;
    Notification.createNotification = origCreateNotif;
  }
});
