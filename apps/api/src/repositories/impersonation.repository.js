const { query } = require("../config/db");

const PREVIEW_SECTIONS = Object.freeze([
  "overview",
  "profile",
  "verification",
  "jobs",
  "applications",
  "matches",
]);

const PREVIEW_TTL_MINUTES = 15;

const FORBIDDEN_PREVIEW_KEYS = new Set([
  "password",
  "password_hash",
  "password_reset_token",
  "password_reset_token_expiry",
  "email_verification_code",
  "email_verification_expires",
  "refresh_token",
  "refreshtoken",
  "access_token",
  "accesstoken",
  "token_hash",
  "license_number",
  "licensenumber",
  "facility_license_number",
  "facilitylicensenumber",
  "professional_license",
  "professionallicense",
  "tin_number",
  "tinnumber",
  "license_document_url",
  "licensedocumenturl",
  "degree_document_url",
  "degreedocumenturl",
  "message_text",
  "content",
  "messages",
]);

function stripForbiddenPreviewFields(value) {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(stripForbiddenPreviewFields);
  if (typeof value !== "object") return value;

  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (FORBIDDEN_PREVIEW_KEYS.has(k.toLowerCase())) continue;
    out[k] = stripForbiddenPreviewFields(v);
  }
  return out;
}

const createSession = async (
  { adminUserId, targetUserId, targetRole, reason, ttlMinutes = PREVIEW_TTL_MINUTES },
  dbClient = null,
) => {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const res = await exec(
    `INSERT INTO admin_impersonation_sessions (
       admin_user_id, target_user_id, target_role, mode, reason, expires_at
     )
     VALUES ($1, $2, $3, 'read_only', $4, NOW() + ($5 * INTERVAL '1 minute'))
     RETURNING id, admin_user_id, target_user_id, target_role, mode, reason, started_at, expires_at, ended_at`,
    [adminUserId, targetUserId, targetRole, reason, ttlMinutes],
  );
  return res.rows[0];
};

const findSessionById = async (sessionId) => {
  try {
    const res = await query(
      `SELECT id, admin_user_id, target_user_id, target_role, mode, reason, started_at, expires_at, ended_at, ended_reason
       FROM admin_impersonation_sessions
       WHERE id = $1`,
      [sessionId],
    );
    return res.rows[0] || null;
  } catch (err) {
    if (err.code === "22P02") return null;
    throw err;
  }
};

const endSession = async (sessionId, { endedReason = "manual_exit" } = {}, dbClient = null) => {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const res = await exec(
    `UPDATE admin_impersonation_sessions
     SET ended_at = COALESCE(ended_at, NOW()),
         ended_reason = COALESCE(ended_reason, $2)
     WHERE id = $1
     RETURNING id, admin_user_id, target_user_id, target_role, mode, reason, started_at, expires_at, ended_at, ended_reason`,
    [sessionId, endedReason],
  );
  return res.rows[0] || null;
};

const buildCuratedSupportPreview = async ({ targetUserId, targetRole, section }) => {
  const userRes = await query(
    `SELECT id, email, full_name, role, is_email_verified, is_suspended,
            subscription_tier, subscription_status, subscription_current_period_end, created_at
     FROM users
     WHERE id = $1`,
    [targetUserId],
  );
  const user = userRes.rows[0];
  if (!user) return null;

  const normalizedRole = String(targetRole || user.role).toUpperCase();

  const [convRes, empProfRes, orgProfRes] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS conversation_count
       FROM conversations
       WHERE employer_id = $1 OR candidate_id = $1`,
      [targetUserId],
    ),
    normalizedRole === "EMPLOYEE"
      ? query(
          `SELECT id, profession, highest_qualification, clinical_specialty, years_experience,
                  certifications, location, willing_to_relocate, work_type, preferred_shifts,
                  work_mode, salary_min, salary_max, institution_type, languages, culture,
                  health_priorities, free_text, is_complete, verification_status,
                  license_expiry_date, rejection_reason_code, verification_notes,
                  submitted_at, verified_at,
                  (license_document_url IS NOT NULL) AS has_license_document,
                  (degree_document_url IS NOT NULL) AS has_degree_document
           FROM employee_profiles
           WHERE user_id = $1`,
          [targetUserId],
        )
      : Promise.resolve({ rows: [] }),
    normalizedRole === "EMPLOYER"
      ? query(
          `SELECT id, company_name, location, institution_type, verification_status,
                  rejection_reason_code, verification_notes, submitted_at, verified_at,
                  (license_document_url IS NOT NULL) AS has_license_document
           FROM employer_profiles
           WHERE user_id = $1`,
          [targetUserId],
        )
      : Promise.resolve({ rows: [] }),
  ]);

  const empProf = empProfRes.rows[0] || null;
  const orgProf = orgProfRes.rows[0] || null;
  const conversationCount = convRes.rows[0]?.conversation_count || 0;

  let sectionData = {};

  if (section === "overview") {
    const [jobsRes, appsRes, savedRes] = await Promise.all([
      normalizedRole === "EMPLOYER"
        ? query(
            `SELECT COUNT(*)::int AS total_jobs,
                    COUNT(*) FILTER (WHERE is_active = true)::int AS active_jobs
             FROM jobs WHERE employer_id = $1`,
            [targetUserId],
          )
        : Promise.resolve({ rows: [{ total_jobs: 0, active_jobs: 0 }] }),
      normalizedRole === "EMPLOYEE"
        ? query(
            `SELECT COUNT(*)::int AS applications_count FROM applications WHERE professional_id = $1`,
            [targetUserId],
          )
        : query(
            `SELECT COUNT(*)::int AS applications_count
             FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.employer_id = $1`,
            [targetUserId],
          ),
      normalizedRole === "EMPLOYEE"
        ? query(
            `SELECT COUNT(*)::int AS saved_count FROM saved_jobs WHERE professional_id = $1`,
            [targetUserId],
          )
        : Promise.resolve({ rows: [{ saved_count: 0 }] }),
    ]);

    sectionData = {
      account: {
        id: user.id,
        fullName: user.full_name,
        companyName: orgProf?.company_name || null,
        email: user.email,
        role: user.role,
        isEmailVerified: Boolean(user.is_email_verified),
        isSuspended: Boolean(user.is_suspended),
        createdAt: user.created_at,
      },
      subscription: {
        tier: user.subscription_tier || "free",
        status: user.subscription_status || "none",
        currentPeriodEnd: user.subscription_current_period_end || null,
      },
      counts: {
        conversationCount,
        totalJobs: jobsRes.rows[0]?.total_jobs || 0,
        activeJobs: jobsRes.rows[0]?.active_jobs || 0,
        applicationsCount: appsRes.rows[0]?.applications_count || 0,
        savedJobsCount: savedRes.rows[0]?.saved_count || 0,
      },
      verificationStatus:
        normalizedRole === "EMPLOYER"
          ? orgProf?.verification_status || "unverified"
          : empProf?.verification_status || "unverified",
    };
  } else if (section === "profile") {
    sectionData =
      normalizedRole === "EMPLOYER"
        ? {
            companyName: orgProf?.company_name || null,
            location: orgProf?.location || null,
            institutionType: orgProf?.institution_type || null,
          }
        : {
            profession: empProf?.profession || null,
            highestQualification: empProf?.highest_qualification || null,
            clinicalSpecialty: empProf?.clinical_specialty || null,
            yearsExperience: empProf?.years_experience ?? null,
            certifications: empProf?.certifications || [],
            location: empProf?.location || null,
            willingToRelocate: Boolean(empProf?.willing_to_relocate),
            workType: empProf?.work_type || null,
            workMode: empProf?.work_mode || null,
            preferredShifts: empProf?.preferred_shifts || null,
            institutionType: empProf?.institution_type || null,
            salaryMin: empProf?.salary_min ?? null,
            salaryMax: empProf?.salary_max ?? null,
            languages: empProf?.languages || [],
            culture: empProf?.culture || null,
            healthPriorities: empProf?.health_priorities || [],
            freeText: empProf?.free_text || null,
            isComplete: Boolean(empProf?.is_complete),
          };
  } else if (section === "verification") {
    const prof = normalizedRole === "EMPLOYER" ? orgProf : empProf;
    sectionData = {
      isEmailVerified: Boolean(user.is_email_verified),
      verificationStatus: prof?.verification_status || "unverified",
      submittedAt: prof?.submitted_at || null,
      verifiedAt: prof?.verified_at || null,
      rejectionReasonCode: prof?.rejection_reason_code || null,
      verificationNotes: prof?.verification_notes || null,
      licenseExpiryDate: prof?.license_expiry_date || null,
      hasLicenseDocument: Boolean(prof?.has_license_document),
      hasDegreeDocument: Boolean(prof?.has_degree_document),
    };
  } else if (section === "jobs") {
    if (normalizedRole === "EMPLOYER") {
      const jobsRes = await query(
        `SELECT j.id, j.title, j.city, j.location, j.work_type, j.work_mode, j.is_active, j.created_at,
                (SELECT COUNT(*)::int FROM applications a WHERE a.job_id = j.id) AS applicant_count
         FROM jobs j
         WHERE j.employer_id = $1
         ORDER BY j.created_at DESC
         LIMIT 25`,
        [targetUserId],
      );
      sectionData = { items: jobsRes.rows };
    } else {
      const savedRes = await query(
        `SELECT s.job_id AS id, j.title, j.city, j.location, j.is_active, s.created_at AS saved_at,
                COALESCE(NULLIF(TRIM(ep.company_name), ''), 'Healthcare employer') AS company_name
         FROM saved_jobs s
         JOIN jobs j ON j.id = s.job_id
         LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
         WHERE s.professional_id = $1
         ORDER BY s.created_at DESC
         LIMIT 25`,
        [targetUserId],
      );
      sectionData = { items: savedRes.rows };
    }
  } else if (section === "applications") {
    if (normalizedRole === "EMPLOYEE") {
      const appsRes = await query(
        `SELECT a.id, a.job_id, a.status, a.applied_at, j.title AS job_title, j.is_active,
                COALESCE(NULLIF(TRIM(ep.company_name), ''), 'Healthcare employer') AS company_name
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
         WHERE a.professional_id = $1
         ORDER BY a.applied_at DESC
         LIMIT 25`,
        [targetUserId],
      );
      sectionData = { items: appsRes.rows };
    } else {
      const appsRes = await query(
        `SELECT a.id, a.job_id, a.status, a.applied_at, j.title AS job_title,
                COALESCE(NULLIF(TRIM(u.full_name), ''), 'Healthcare Professional') AS applicant_name
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN users u ON u.id = a.professional_id
         WHERE j.employer_id = $1
         ORDER BY a.applied_at DESC
         LIMIT 25`,
        [targetUserId],
      );
      sectionData = { items: appsRes.rows };
    }
  } else if (section === "matches") {
    if (normalizedRole === "EMPLOYEE") {
      const matchJobsRes = await query(
        `SELECT j.id, j.title, j.city, j.location, j.work_type, j.work_mode, j.institution_type,
                COALESCE(NULLIF(TRIM(ep.company_name), ''), 'Healthcare employer') AS company_name
         FROM jobs j
         JOIN users u ON u.id = j.employer_id
         LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
         WHERE j.is_active = true AND COALESCE(u.is_suspended, false) = false
         ORDER BY j.created_at DESC
         LIMIT 10`,
      );
      sectionData = {
        note: "Read-only active opportunity snapshot (live AI scoring is omitted in preview).",
        items: matchJobsRes.rows,
      };
    } else {
      const activeJobsRes = await query(
        `SELECT id, title, city, location, work_type, work_mode
         FROM jobs
         WHERE employer_id = $1 AND is_active = true
         ORDER BY created_at DESC
         LIMIT 10`,
        [targetUserId],
      );
      sectionData = {
        note: "Active jobs eligible for candidate matching (candidate licenses remain redacted).",
        items: activeJobsRes.rows,
      };
    }
  }

  return stripForbiddenPreviewFields({
    section,
    targetUser: {
      id: user.id,
      fullName: user.full_name,
      companyName: orgProf?.company_name || null,
      email: user.email,
      role: user.role,
      isSuspended: Boolean(user.is_suspended),
    },
    conversationCount,
    data: sectionData,
  });
};

module.exports = {
  PREVIEW_SECTIONS,
  PREVIEW_TTL_MINUTES,
  FORBIDDEN_PREVIEW_KEYS,
  stripForbiddenPreviewFields,
  createSession,
  findSessionById,
  endSession,
  buildCuratedSupportPreview,
};
