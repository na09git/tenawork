const { pool, query } = require("../config/db");
const {
  CLAIM_LOCK_MINUTES,
  EXPIRING_SOON_DAYS,
  REJECTION_REASON_CODES,
  buildClinicianFeedbackMessage,
  canTransitionStatus,
  computeExpiryInfo,
  computeSlaInfo,
  isClaimActive,
  normalizeVerificationStatus,
} = require("../constants/verificationWorkflow");
const { recordAdminAudit } = require("../services/auditService");
const { notifyVerificationStatusChange } = require("../services/notification.service");
const { createSignedDocumentUrl } = require("../utils/signedDocumentUrl");
const ApiError = require("../utils/apiError");

function attachOwnerSignedDocs(row, role, profileId) {
  if (!row || !profileId) return row;
  const licenseSigned = row.license_document_url
    ? createSignedDocumentUrl({
        role,
        profileId,
        docType: "license",
        storedUrl: row.license_document_url,
      })
    : null;
  const degreeSigned = row.degree_document_url
    ? createSignedDocumentUrl({
        role,
        profileId,
        docType: "degree",
        storedUrl: row.degree_document_url,
      })
    : null;

  return {
    ...row,
    verification_status: normalizeVerificationStatus(row.verification_status),
    has_license_document: Boolean(row.license_document_url),
    has_degree_document: Boolean(row.degree_document_url),
    license_document_url: licenseSigned?.url || null,
    degree_document_url: degreeSigned?.url || null,
  };
}

const getMyVerification = async (userId, role) => {
  if (role === "EMPLOYEE") {
    const res = await query(
      `SELECT u.id AS user_id,
              u.email,
              u.full_name,
              u.role,
              u.is_email_verified,
              ep.id AS profile_id,
              COALESCE(ep.verification_status, 'unverified') AS verification_status,
              ep.license_number,
              ep.license_expiry_date,
              ep.license_document_url,
              ep.degree_document_url,
              ep.rejection_reason_code,
              ep.verification_notes,
              ep.submitted_at,
              ep.verified_at,
              ep.updated_at
       FROM users u
       LEFT JOIN employee_profiles ep ON ep.user_id = u.id
       WHERE u.id = $1`,
      [userId],
    );
    const row = res.rows[0] || null;
    if (!row) return null;
    const expiryInfo = computeExpiryInfo(row.license_expiry_date);
    return {
      ...attachOwnerSignedDocs(row, "EMPLOYEE", row.profile_id),
      ...expiryInfo,
    };
  }

  if (role === "EMPLOYER") {
    const res = await query(
      `SELECT u.id AS user_id,
              u.email,
              u.full_name,
              u.role,
              u.is_email_verified,
              emp.id AS profile_id,
              emp.company_name,
              COALESCE(emp.verification_status, 'unverified') AS verification_status,
              emp.facility_license_number,
              emp.tin_number,
              emp.license_document_url,
              emp.rejection_reason_code,
              emp.verification_notes,
              emp.submitted_at,
              emp.verified_at,
              emp.updated_at
       FROM users u
       LEFT JOIN employer_profiles emp ON emp.user_id = u.id
       WHERE u.id = $1`,
      [userId],
    );
    const row = res.rows[0] || null;
    if (!row) return null;
    return attachOwnerSignedDocs(row, "EMPLOYER", row.profile_id);
  }

  const res = await query(
    `SELECT id AS user_id,
            email,
            full_name,
            role,
            is_email_verified
     FROM users
     WHERE id = $1`,
    [userId],
  );
  if (!res.rows[0]) return null;
  return {
    ...res.rows[0],
    verification_status: "approved",
  };
};

const getRawVerificationState = async (userId, role) => {
  const table =
    role === "EMPLOYEE"
      ? "employee_profiles"
      : role === "EMPLOYER"
        ? "employer_profiles"
        : null;
  if (!table) return null;

  const res = await query(`SELECT * FROM ${table} WHERE user_id = $1`, [userId]);
  return res.rows[0] || null;
};

const submitEmployeeVerification = async (
  userId,
  { licenseNumber, licenseExpiryDate, licenseDocumentUrl, degreeDocumentUrl },
) => {
  const existing = await getRawVerificationState(userId, "EMPLOYEE");
  if (existing && !canTransitionStatus(existing.verification_status, "submitted")) {
    throw new ApiError(
      "Your submission is currently under active compliance review. Please wait for the review decision before resubmitting.",
      409,
    );
  }

  const result = await query(
    `INSERT INTO employee_profiles (
       user_id,
       license_number,
       license_expiry_date,
       license_document_url,
       degree_document_url,
       professional_license,
       verification_status,
       rejection_reason_code,
       verification_notes,
       submitted_at,
       claimed_by_admin_id,
       claimed_at,
       claim_expires_at,
       expiry_notified_at,
       verified_at
     )
     VALUES ($1, $2, $3, $4, $5, $2, 'submitted', NULL, NULL, NOW(), NULL, NULL, NULL, NULL, NULL)
     ON CONFLICT (user_id) DO UPDATE SET
       license_number = EXCLUDED.license_number,
       license_expiry_date = EXCLUDED.license_expiry_date,
       license_document_url = COALESCE(EXCLUDED.license_document_url, employee_profiles.license_document_url),
       degree_document_url = COALESCE(EXCLUDED.degree_document_url, employee_profiles.degree_document_url),
       professional_license = COALESCE(NULLIF(TRIM(employee_profiles.professional_license), ''), EXCLUDED.license_number),
       verification_status = 'submitted',
       rejection_reason_code = NULL,
       verification_notes = NULL,
       submitted_at = NOW(),
       claimed_by_admin_id = NULL,
       claimed_at = NULL,
       claim_expires_at = NULL,
       expiry_notified_at = NULL,
       verified_at = NULL,
       updated_at = NOW()
     RETURNING *`,
    [
      userId,
      licenseNumber,
      licenseExpiryDate || null,
      licenseDocumentUrl || null,
      degreeDocumentUrl || null,
    ],
  );

  return result.rows[0];
};

const submitEmployerVerification = async (
  userId,
  { facilityLicenseNumber, tinNumber, licenseDocumentUrl },
) => {
  const existing = await getRawVerificationState(userId, "EMPLOYER");
  if (existing && !canTransitionStatus(existing.verification_status, "submitted")) {
    throw new ApiError(
      "Your submission is currently under active compliance review. Please wait for the review decision before resubmitting.",
      409,
    );
  }

  const result = await query(
    `INSERT INTO employer_profiles (
       user_id,
       facility_license_number,
       tin_number,
       license_document_url,
       verification_status,
       rejection_reason_code,
       verification_notes,
       submitted_at,
       claimed_by_admin_id,
       claimed_at,
       claim_expires_at,
       expiry_notified_at,
       verified_at
     )
     VALUES ($1, $2, $3, $4, 'submitted', NULL, NULL, NOW(), NULL, NULL, NULL, NULL, NULL)
     ON CONFLICT (user_id) DO UPDATE SET
       facility_license_number = EXCLUDED.facility_license_number,
       tin_number = EXCLUDED.tin_number,
       license_document_url = COALESCE(EXCLUDED.license_document_url, employer_profiles.license_document_url),
       verification_status = 'submitted',
       rejection_reason_code = NULL,
       verification_notes = NULL,
       submitted_at = NOW(),
       claimed_by_admin_id = NULL,
       claimed_at = NULL,
       claim_expires_at = NULL,
       expiry_notified_at = NULL,
       verified_at = NULL,
       updated_at = NOW()
     RETURNING *`,
    [userId, facilityLicenseNumber, tinNumber, licenseDocumentUrl || null],
  );

  return result.rows[0];
};

function mapClaimInfo(row, now = new Date()) {
  if (!isClaimActive(row, now)) return null;
  return {
    adminId: row.claimed_by_admin_id,
    adminName: row.claimed_by_name || row.claimed_by_email || "Reviewer",
    adminEmail: row.claimed_by_email || null,
    claimedAt: row.claimed_at || null,
    expiresAt: row.claim_expires_at || null,
  };
}

function buildStatusClause(normalizedStatus, column) {
  if (!normalizedStatus || normalizedStatus === "all") return { clause: "", values: [] };
  if (normalizedStatus === "open") {
    return {
      clause: `AND ${column} IN ('submitted', 'in_review')`,
      values: [],
    };
  }
  const canonical = normalizeVerificationStatus(normalizedStatus);
  return {
    clause: `AND ${column} = $1`,
    values: [canonical],
  };
}

const expireOverdueCredentials = async ({ actorAdmin = null, req = null } = {}) => {
  const client = await pool.connect();
  const expiredProfiles = [];
  const expiringSoonProfiles = [];

  try {
    await client.query("BEGIN");

    const overdueRes = await client.query(
      `SELECT ep.*, u.email AS user_email, u.full_name AS user_full_name
       FROM employee_profiles ep
       JOIN users u ON u.id = ep.user_id
       WHERE ep.verification_status = 'approved'
         AND ep.license_expiry_date IS NOT NULL
         AND ep.license_expiry_date < CURRENT_DATE
       FOR UPDATE OF ep`,
    );

    for (const row of overdueRes.rows) {
      const expiryStr = row.license_expiry_date
        ? new Date(row.license_expiry_date).toISOString().slice(0, 10)
        : "past date";
      const message = `Practicing license expired on ${expiryStr}. Please upload a renewed license to restore verification.`;

      const updRes = await client.query(
        `UPDATE employee_profiles
         SET verification_status = 'expired',
             verified_at = NULL,
             verification_notes = $1,
             claimed_by_admin_id = NULL,
             claimed_at = NULL,
             claim_expires_at = NULL,
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [message, row.id],
      );
      const updated = updRes.rows[0];
      expiredProfiles.push(updated);

      await recordAdminAudit({
        client,
        req,
        actor: actorAdmin || {
          id: null,
          email: "system-expiry-sweeper",
          role: "SYSTEM",
          admin_role: null,
        },
        action: "verification.expired",
        targetType: "employee_profile",
        targetId: row.id,
        beforeValue: row,
        afterValue: updated,
        reason: `Automatic credential expiration past license_expiry_date (${expiryStr})`,
        isMutation: true,
      });

      await notifyVerificationStatusChange({
        userId: row.user_id,
        role: "EMPLOYEE",
        status: "expired",
        message,
        licenseExpiryDate: expiryStr,
        dbClient: client,
      });
    }

    // Notify approved clinicians whose license expires within EXPIRING_SOON_DAYS once
    const soonRes = await client.query(
      `SELECT ep.id, ep.user_id, ep.license_expiry_date
       FROM employee_profiles ep
       WHERE ep.verification_status = 'approved'
         AND ep.license_expiry_date IS NOT NULL
         AND ep.license_expiry_date >= CURRENT_DATE
         AND ep.license_expiry_date <= (CURRENT_DATE + ($1 * INTERVAL '1 day'))
         AND ep.expiry_notified_at IS NULL
       FOR UPDATE OF ep`,
      [EXPIRING_SOON_DAYS],
    );

    for (const row of soonRes.rows) {
      const expiryStr = new Date(row.license_expiry_date).toISOString().slice(0, 10);
      await client.query(
        `UPDATE employee_profiles SET expiry_notified_at = NOW() WHERE id = $1`,
        [row.id],
      );
      await notifyVerificationStatusChange({
        userId: row.user_id,
        role: "EMPLOYEE",
        status: "expiring_soon",
        licenseExpiryDate: expiryStr,
        dbClient: client,
      });
      expiringSoonProfiles.push({ profileId: row.id, expiryDate: expiryStr });
    }

    await client.query("COMMIT");
    return {
      expiredCount: expiredProfiles.length,
      expiringSoonNotifiedCount: expiringSoonProfiles.length,
    };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback error
    }
    throw err;
  } finally {
    client.release();
  }
};

const listForAdmin = async ({
  status = "open",
  role = "ALL",
  licenseType = "",
  region = "",
  age = "",
  q = "",
} = {}) => {
  const normalizedStatus = String(status || "open").toLowerCase();
  const normalizedRole = String(role || "ALL").toUpperCase();
  const filterLicenseType = String(licenseType || "").trim().toLowerCase();
  const filterRegion = String(region || "").trim().toLowerCase();
  const filterAge = String(age || "").trim().toLowerCase();
  const filterQuery = String(q || "").trim().toLowerCase();

  const items = [];
  const now = new Date();

  if (normalizedRole === "ALL" || normalizedRole === "EMPLOYEE") {
    const { clause: statusWhere, values } = buildStatusClause(
      normalizedStatus,
      "ep.verification_status",
    );

    const empRes = await query(
      `SELECT ep.id AS profile_id,
              u.id AS user_id,
              u.full_name,
              u.email,
              u.role,
              u.is_email_verified,
              ep.verification_status,
              ep.profession,
              ep.highest_qualification,
              ep.clinical_specialty,
              ep.location,
              ep.license_number,
              ep.license_expiry_date,
              ep.license_document_url,
              ep.degree_document_url,
              ep.rejection_reason_code,
              ep.verification_notes,
              ep.verified_at,
              COALESCE(ep.submitted_at, ep.updated_at) AS submitted_at,
              ep.claimed_by_admin_id,
              ep.claimed_at,
              ep.claim_expires_at,
              claimer.full_name AS claimed_by_name,
              claimer.email AS claimed_by_email
       FROM employee_profiles ep
       JOIN users u ON u.id = ep.user_id
       LEFT JOIN users claimer ON claimer.id = ep.claimed_by_admin_id
       WHERE u.role = 'EMPLOYEE' ${statusWhere}
       ORDER BY COALESCE(ep.submitted_at, ep.updated_at) ASC NULLS LAST`,
      values,
    );

    items.push(
      ...empRes.rows.map((row) => {
        const canonicalStatus = normalizeVerificationStatus(row.verification_status);
        const submittedAt = row.submitted_at || null;
        const sla = computeSlaInfo(submittedAt, canonicalStatus, now);
        const expiry = computeExpiryInfo(row.license_expiry_date, now);
        const regionLabel = row.location || null;

        return {
          profileId: row.profile_id,
          userId: row.user_id,
          name: row.full_name || "Healthcare Professional",
          fullName: row.full_name || "Healthcare Professional",
          email: row.email,
          role: "EMPLOYEE",
          isEmailVerified: Boolean(row.is_email_verified),
          verificationStatus: canonicalStatus,
          licenseType: row.profession || null,
          profession: row.profession || null,
          highestQualification: row.highest_qualification || null,
          clinicalSpecialty: row.clinical_specialty || null,
          region: regionLabel,
          location: row.location || null,
          licenseNumber: row.license_number || null,
          licenseExpiryDate: row.license_expiry_date || null,
          facilityLicenseNumber: null,
          tinNumber: null,
          hasLicenseDocument: Boolean(row.license_document_url),
          hasDegreeDocument: Boolean(row.degree_document_url),
          rejectionReasonCode: row.rejection_reason_code || null,
          verificationNotes: row.verification_notes || null,
          verifiedAt: row.verified_at || null,
          submittedAt,
          claim: mapClaimInfo(row, now),
          ...sla,
          ...expiry,
        };
      }),
    );
  }

  if (normalizedRole === "ALL" || normalizedRole === "EMPLOYER") {
    const { clause: statusWhere, values } = buildStatusClause(
      normalizedStatus,
      "emp.verification_status",
    );

    const orgRes = await query(
      `SELECT emp.id AS profile_id,
              u.id AS user_id,
              u.full_name,
              u.email,
              u.role,
              u.is_email_verified,
              emp.company_name,
              emp.institution_type,
              emp.location,
              emp.verification_status,
              emp.facility_license_number,
              emp.tin_number,
              emp.license_document_url,
              emp.rejection_reason_code,
              emp.verification_notes,
              emp.verified_at,
              COALESCE(emp.submitted_at, emp.updated_at) AS submitted_at,
              emp.claimed_by_admin_id,
              emp.claimed_at,
              emp.claim_expires_at,
              claimer.full_name AS claimed_by_name,
              claimer.email AS claimed_by_email
       FROM employer_profiles emp
       JOIN users u ON u.id = emp.user_id
       LEFT JOIN users claimer ON claimer.id = emp.claimed_by_admin_id
       WHERE u.role = 'EMPLOYER' ${statusWhere}
       ORDER BY COALESCE(emp.submitted_at, emp.updated_at) ASC NULLS LAST`,
      values,
    );

    items.push(
      ...orgRes.rows.map((row) => {
        const canonicalStatus = normalizeVerificationStatus(row.verification_status);
        const submittedAt = row.submitted_at || null;
        const sla = computeSlaInfo(submittedAt, canonicalStatus, now);

        return {
          profileId: row.profile_id,
          userId: row.user_id,
          name: row.company_name || row.full_name || "Healthcare Facility",
          fullName: row.full_name || row.company_name || "Healthcare Facility",
          companyName: row.company_name || null,
          email: row.email,
          role: "EMPLOYER",
          isEmailVerified: Boolean(row.is_email_verified),
          verificationStatus: canonicalStatus,
          licenseType: row.institution_type || null,
          institutionType: row.institution_type || null,
          region: row.location || null,
          location: row.location || null,
          licenseNumber: null,
          licenseExpiryDate: null,
          facilityLicenseNumber: row.facility_license_number || null,
          tinNumber: row.tin_number || null,
          hasLicenseDocument: Boolean(row.license_document_url),
          hasDegreeDocument: false,
          rejectionReasonCode: row.rejection_reason_code || null,
          verificationNotes: row.verification_notes || null,
          verifiedAt: row.verified_at || null,
          submittedAt,
          claim: mapClaimInfo(row, now),
          ...sla,
          daysUntilExpiry: null,
          isExpired: false,
          isExpiringSoon: false,
        };
      }),
    );
  }

  let filtered = items;
  if (filterLicenseType) {
    filtered = filtered.filter((item) =>
      String(item.licenseType || "").toLowerCase().includes(filterLicenseType),
    );
  }
  if (filterRegion) {
    filtered = filtered.filter((item) =>
      String(item.region || "").toLowerCase().includes(filterRegion),
    );
  }
  if (filterAge === "sla_breached") {
    filtered = filtered.filter((item) => item.slaBreached);
  } else if (filterAge === "expiring_soon") {
    filtered = filtered.filter((item) => item.isExpiringSoon || item.isExpired);
  } else if (filterAge === "over_12h") {
    filtered = filtered.filter((item) => item.slaAgeHours >= 12);
  }
  if (filterQuery) {
    filtered = filtered.filter((item) =>
      [
        item.name,
        item.fullName,
        item.companyName,
        item.email,
        item.licenseNumber,
        item.facilityLicenseNumber,
        item.tinNumber,
        item.region,
        item.licenseType,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(filterQuery)),
    );
  }

  // Default oldest-first ordering by submittedAt
  filtered.sort(
    (a, b) =>
      new Date(a.submittedAt || 0).getTime() -
      new Date(b.submittedAt || 0).getTime(),
  );

  return filtered;
};

const findProfileByRoleAndId = async (role, profileId, dbClient = null, forUpdate = false) => {
  const normalizedRole = String(role || "").toUpperCase();
  const table =
    normalizedRole === "EMPLOYEE"
      ? "employee_profiles"
      : normalizedRole === "EMPLOYER"
        ? "employer_profiles"
        : null;

  if (!table) return null;
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const lockSql = forUpdate ? " FOR UPDATE" : "";

  try {
    const result = await exec(
      `SELECT * FROM ${table} WHERE id = $1${lockSql}`,
      [profileId],
    );
    return result.rows[0] || null;
  } catch (err) {
    if (err.code === "22P02") return null;
    throw err;
  }
};

const claimVerification = async ({ role, profileId, adminUser, dbClient }) => {
  const normalizedRole = String(role || "").toUpperCase();
  const table =
    normalizedRole === "EMPLOYEE"
      ? "employee_profiles"
      : normalizedRole === "EMPLOYER"
        ? "employer_profiles"
        : null;
  if (!table) return { notFound: true };

  const current = await findProfileByRoleAndId(normalizedRole, profileId, dbClient, true);
  if (!current) return { notFound: true };

  const currentStatus = normalizeVerificationStatus(current.verification_status);
  const now = new Date();
  const activeClaim = isClaimActive(current, now);

  if (activeClaim && String(current.claimed_by_admin_id) !== String(adminUser.id)) {
    return { conflict: "Verification is currently claimed by another reviewer" };
  }

  if (currentStatus === "submitted") {
    if (!canTransitionStatus("submitted", "in_review")) {
      return { invalidTransition: `Cannot claim verification in status '${currentStatus}'` };
    }
  } else if (currentStatus !== "in_review") {
    return {
      invalidTransition: `Only 'submitted' or expired 'in_review' items can be claimed (current: '${currentStatus}')`,
    };
  }

  const res = await dbClient.query(
    `UPDATE ${table}
     SET verification_status = 'in_review',
         claimed_by_admin_id = $1,
         claimed_at = NOW(),
         claim_expires_at = NOW() + ($2 * INTERVAL '1 minute'),
         updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [adminUser.id, CLAIM_LOCK_MINUTES, profileId],
  );

  return {
    previous: current,
    updated: res.rows[0],
    transitionedFromSubmitted: currentStatus === "submitted",
  };
};

const releaseVerification = async ({
  role,
  profileId,
  adminUser,
  allowOverride = false,
  dbClient,
}) => {
  const normalizedRole = String(role || "").toUpperCase();
  const table =
    normalizedRole === "EMPLOYEE"
      ? "employee_profiles"
      : normalizedRole === "EMPLOYER"
        ? "employer_profiles"
        : null;
  if (!table) return { notFound: true };

  const current = await findProfileByRoleAndId(normalizedRole, profileId, dbClient, true);
  if (!current) return { notFound: true };

  const activeClaim = isClaimActive(current);
  if (
    activeClaim &&
    !allowOverride &&
    String(current.claimed_by_admin_id) !== String(adminUser.id)
  ) {
    return { conflict: "Only the claiming reviewer or a Super Admin can release this lock" };
  }

  const currentStatus = normalizeVerificationStatus(current.verification_status);
  const nextStatus = currentStatus === "in_review" ? "submitted" : currentStatus;

  const res = await dbClient.query(
    `UPDATE ${table}
     SET verification_status = $1::varchar(20),
         claimed_by_admin_id = NULL,
         claimed_at = NULL,
         claim_expires_at = NULL,
         updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [nextStatus, profileId],
  );

  return {
    previous: current,
    updated: res.rows[0],
  };
};

const reviewProfileVerification = async ({
  role,
  profileId,
  action,
  reasonCode = null,
  notes = "",
  adminUser = null,
  allowOverride = false,
  dbClient = null,
}) => {
  const normalizedRole = String(role || "").toUpperCase();
  const table =
    normalizedRole === "EMPLOYEE"
      ? "employee_profiles"
      : normalizedRole === "EMPLOYER"
        ? "employer_profiles"
        : null;

  if (!table) return { notFound: true };

  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const current = await findProfileByRoleAndId(
    normalizedRole,
    profileId,
    dbClient,
    Boolean(dbClient),
  );
  if (!current) return { notFound: true };

  const currentStatus = normalizeVerificationStatus(current.verification_status);
  const nextStatus =
    action === "approve"
      ? "approved"
      : action === "request_more_info"
        ? "needs_more_info"
        : "rejected";

  if (!canTransitionStatus(currentStatus, nextStatus)) {
    return {
      invalidTransition: `Invalid transition from '${currentStatus}' to '${nextStatus}'. Claim the item into 'in_review' first.`,
    };
  }

  if (
    adminUser &&
    isClaimActive(current) &&
    !allowOverride &&
    String(current.claimed_by_admin_id) !== String(adminUser.id)
  ) {
    return { conflict: "Verification lock is held by another reviewer" };
  }

  const normalizedReasonCode =
    action === "approve" ? null : reasonCode || (notes ? "OTHER" : null);
  const feedbackMessage = buildClinicianFeedbackMessage({
    action,
    reasonCode: normalizedReasonCode,
    notes,
  });

  if (
    (action === "reject" || action === "request_more_info") &&
    normalizedReasonCode &&
    !REJECTION_REASON_CODES[normalizedReasonCode]
  ) {
    return { invalidInput: "Unrecognized verification reasonCode" };
  }

  try {
    const result = await exec(
      `UPDATE ${table}
       SET verification_status = $1::varchar(20),
           rejection_reason_code = $2,
           verification_notes = $3,
           verified_at = CASE WHEN $1::text = 'approved' THEN NOW() ELSE NULL END,
           claimed_by_admin_id = NULL,
           claimed_at = NULL,
           claim_expires_at = NULL,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [nextStatus, normalizedReasonCode, feedbackMessage, profileId],
    );
    return {
      previous: current,
      updated: result.rows[0] || null,
      nextStatus,
      reasonCode: normalizedReasonCode,
      feedbackMessage,
    };
  } catch (err) {
    if (err.code === "22P02") return { notFound: true };
    throw err;
  }
};

module.exports = {
  getMyVerification,
  submitEmployeeVerification,
  submitEmployerVerification,
  listForAdmin,
  findProfileByRoleAndId,
  claimVerification,
  releaseVerification,
  reviewProfileVerification,
  expireOverdueCredentials,
};
