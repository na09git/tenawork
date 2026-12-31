const { pool, query } = require("../config/db");

const PUBLIC_COLUMNS = `id, email, full_name, role, admin_role, photo, is_email_verified, is_suspended, subscription_tier, subscription_status, subscription_current_period_end, created_at, updated_at`;

const UPDATABLE_FIELDS = {
  full_name: "full_name",
  email: "email",
  photo: "photo",
};

const createWithProfile = async ({
  email,
  full_name,
  hashedPassword,
  role,
}) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userResult = await client.query(
      `INSERT INTO users (email, full_name, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING ${PUBLIC_COLUMNS}`,
      [email, full_name, hashedPassword, role],
    );
    const user = userResult.rows[0];

    if (role === "EMPLOYEE") {
      await client.query(
        `INSERT INTO employee_profiles (user_id) VALUES ($1)`,
        [user.id],
      );
    } else if (role === "EMPLOYER") {
      await client.query(
        `INSERT INTO employer_profiles (user_id, company_name) VALUES ($1, $2)`,
        [user.id, full_name],
      );
    }

    await client.query("COMMIT");
    return user;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

// Includes password (needed by login) but NOT the reset token columns
const findByEmail = async (email) => {
  const result = await query(
    `SELECT ${PUBLIC_COLUMNS}, password FROM users WHERE email = $1`,
    [email],
  );
  return result.rows[0] || null;
};

const findById = async (userId) => {
  const result = await query(
    `SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`,
    [userId],
  );
  return result.rows[0] || null;
};

const findByIdWithPassword = async (userId) => {
  const result = await query(
    `SELECT ${PUBLIC_COLUMNS}, password FROM users WHERE id = $1`,
    [userId],
  );
  return result.rows[0] || null;
};

const updateById = async (userId, updates) => {
  const params = [];
  const setClauses = [];

  for (const [key, value] of Object.entries(updates)) {
    if (UPDATABLE_FIELDS[key] && value !== undefined) {
      params.push(value);
      setClauses.push(`${UPDATABLE_FIELDS[key]} = $${params.length}`);
    }
  }

  if (setClauses.length === 0) {
    return findById(userId); // nothing to update, return current user instead of null
  }

  if (updates.email !== undefined) {
    setClauses.push(
      `is_email_verified = false`,
      `email_verification_code = NULL`,
      `email_verification_expires = NULL`,
    );
  }

  params.push(userId);
  const result = await query(
    `UPDATE users
     SET ${setClauses.join(", ")}, updated_at = NOW()
     WHERE id = $${params.length}
     RETURNING ${PUBLIC_COLUMNS}`,
    params,
  );

  return result.rows[0] || null;
};

// ---- Password reset ----

const setResetToken = async (userId, tokenHash, expiresAt, client = pool) => {
  await client.query(
    `UPDATE users
     SET password_reset_token = $1, password_reset_token_expiry = $2
     WHERE id = $3`,
    [tokenHash, expiresAt, userId],
  );
};

// Returns the user only if the token matches and has not expired
const findByValidResetToken = async (userId, token) => {
  const result = await query(
    `SELECT ${PUBLIC_COLUMNS} FROM users
     WHERE id = $1
       AND password_reset_token = $2
       AND password_reset_token_expiry > NOW()`,
    [userId, token],
  );
  return result.rows[0] || null;
};

// Sets the new password and clears the reset token atomically so it is single-use
const updatePassword = async (
  userId,
  hashedPassword,
  expectedTokenHash = null,
) => {
  const params = [hashedPassword, userId];
  let tokenCondition = "";
  if (expectedTokenHash) {
    params.push(expectedTokenHash);
    tokenCondition = ` AND password_reset_token = $3 AND password_reset_token_expiry > NOW()`;
  }

  const result = await query(
    `UPDATE users
     SET password = $1,
         password_reset_token = NULL,
         password_reset_token_expiry = NULL,
         updated_at = NOW()
     WHERE id = $2${tokenCondition}
     RETURNING id`,
    params,
  );
  return result.rows[0] || null;
};

// ---- Email verification OTP ----

const setEmailVerificationOtp = async (userId, code, expiresAt) => {
  const result = await query(
    `UPDATE users
     SET email_verification_code = $1,
         email_verification_expires = $2,
         email_verification_attempts = 0,
         email_verification_sent_at = NOW(),
         updated_at = NOW()
     WHERE id = $3
       AND (
         email_verification_sent_at IS NULL
         OR email_verification_sent_at <= NOW() - INTERVAL '60 seconds'
       )
     RETURNING id`,
    [code, expiresAt, userId],
  );
  return result.rows.length > 0;
};

const verifyEmailWithOtp = async (userId, code) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(
      `SELECT email_verification_code,
              email_verification_expires > NOW() AS code_is_current,
              email_verification_attempts
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [userId],
    );
    const row = current.rows[0];
    if (!row || !row.email_verification_code || !row.code_is_current) {
      await client.query("COMMIT");
      return null;
    }

    if (row.email_verification_code === code) {
      const result = await client.query(
        `UPDATE users
         SET is_email_verified = true,
             email_verification_code = NULL,
             email_verification_expires = NULL,
             email_verification_attempts = 0,
             updated_at = NOW()
         WHERE id = $1
         RETURNING ${PUBLIC_COLUMNS}`,
        [userId],
      );
      await client.query("COMMIT");
      return result.rows[0] || null;
    }

    await client.query(
      `UPDATE users
       SET email_verification_attempts = LEAST(email_verification_attempts + 1, 5),
           email_verification_code = CASE
             WHEN email_verification_attempts + 1 >= 5 THEN NULL
             ELSE email_verification_code
           END,
           email_verification_expires = CASE
             WHEN email_verification_attempts + 1 >= 5 THEN NULL
             ELSE email_verification_expires
           END,
           updated_at = NOW()
       WHERE id = $1`,
      [userId],
    );
    await client.query("COMMIT");
    return null;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const clearEmailVerificationOtp = async (userId, code) => {
  await query(
    `UPDATE users
     SET email_verification_code = NULL,
         email_verification_expires = NULL,
         email_verification_attempts = 0,
         updated_at = NOW()
     WHERE id = $1 AND email_verification_code = $2`,
    [userId, code],
  );
};

const findAuthStatusById = async (userId) => {
  const result = await query(
    `SELECT id, is_suspended
     FROM users
     WHERE id = $1`,
    [userId],
  );
  return result.rows[0] || null;
};

const findAdminAuthById = async (userId) => {
  const result = await query(
    `SELECT id, email, full_name, role, admin_role
     FROM users
     WHERE id = $1`,
    [userId],
  );
  return result.rows[0] || null;
};

const createAdminUser = async ({ email, full_name, hashedPassword, adminRole }, client = null) => {
  const exec = client ? client.query.bind(client) : query;
  const result = await exec(
    `INSERT INTO users (email, full_name, password, role, admin_role, is_email_verified)
     VALUES ($1, $2, $3, 'ADMIN', $4, false)
     RETURNING id, email, full_name, role, admin_role, is_suspended, created_at, updated_at`,
    [email, full_name, hashedPassword, adminRole],
  );
  return result.rows[0] || null;
};

const findAdminById = async (id, dbClient = null) => {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const result = await exec(`SELECT id, email, full_name, role, admin_role, is_suspended, created_at, updated_at FROM users WHERE id = $1 AND role = 'ADMIN' AND admin_role IS NOT NULL`, [id]);
  return result.rows[0] || null;
};

const searchAdminUsers = async ({ q = '', role = '', status = '' } = {}) => {
  const params = [];
  const where = ["role='ADMIN'", 'admin_role IS NOT NULL'];
  if (q.trim()) { params.push(`%${q.trim()}%`); where.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length})`); }
  if (role) { params.push(role); where.push(`admin_role=$${params.length}`); }
  if (status === 'active' || status === 'inactive') { params.push(status === 'inactive'); where.push(`COALESCE(is_suspended, false)=$${params.length}`); }
  const result = await query(`SELECT id, email, full_name, role, admin_role, is_suspended, created_at, updated_at FROM users WHERE ${where.join(' AND ')} ORDER BY created_at DESC`, params);
  return result.rows;
};

const setAdminStatus = async (id, inactive, client = null) => {
  const exec = client ? client.query.bind(client) : query;
  const result = await exec(`UPDATE users SET is_suspended=$1, updated_at=NOW() WHERE id=$2 AND role='ADMIN' AND admin_role IS NOT NULL RETURNING id, email, full_name, role, admin_role, is_suspended, created_at, updated_at`, [inactive, id]);
  return result.rows[0] || null;
};

const countActiveSuperAdmins = async ({ excludeUserId }, client = pool) => {
  const result = await client.query(
    `SELECT COUNT(*)::int AS count
     FROM users
     WHERE role = 'ADMIN'
       AND admin_role = 'super_admin'
       AND COALESCE(is_suspended, false) = false
       AND id <> $1`,
    [excludeUserId],
  );
  return Number(result.rows[0]?.count || 0);
};

const lockAdminUsers = async (client) => {
  const result = await client.query(
    `SELECT id, email, full_name, role, admin_role
     FROM users
     WHERE role = 'ADMIN' AND admin_role IS NOT NULL
     ORDER BY id ASC
     FOR UPDATE`,
  );
  return result.rows;
};

const updateAdminRole = async (userId, adminRole, dbClient = null) => {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const result = await exec(
    `UPDATE users
     SET admin_role = $1,
         updated_at = NOW()
     WHERE id = $2 AND role = 'ADMIN' AND admin_role IS NOT NULL
     RETURNING id, email, full_name, role, admin_role, created_at, updated_at`,
    [adminRole, userId],
  );
  return result.rows[0] || null;
};

const listDirectoryUsers = async ({
  role = "ALL",
  status = "all",
  verificationStatus = "",
  subscriptionStatus = "",
  q = "",
  page = 1,
  limit = 20,
} = {}) => {
  const whereClauses = [`u.role IN ('EMPLOYEE', 'EMPLOYER')`];
  const params = [];

  const normalizedRole = String(role || "ALL").toUpperCase();
  if (normalizedRole === "EMPLOYEE" || normalizedRole === "EMPLOYER") {
    params.push(normalizedRole);
    whereClauses.push(`u.role = $${params.length}`);
  }

  const normalizedStatus = String(status || "all").toLowerCase();
  if (normalizedStatus === "suspended") {
    whereClauses.push(`u.is_suspended = true`);
  } else if (normalizedStatus === "active") {
    whereClauses.push(`u.is_suspended = false`);
  }

  if (verificationStatus && verificationStatus !== "all") {
    const rawVerif = String(verificationStatus).trim().toLowerCase();
    const mapped =
      rawVerif === "pending"
        ? "submitted"
        : rawVerif === "verified"
          ? "approved"
          : rawVerif;
    params.push(mapped);
    whereClauses.push(
      `COALESCE(CASE WHEN u.role = 'EMPLOYER' THEN emp.verification_status ELSE ep.verification_status END, 'unverified') = $${params.length}`,
    );
  }

  if (subscriptionStatus && subscriptionStatus !== "all") {
    params.push(String(subscriptionStatus).trim().toLowerCase());
    whereClauses.push(`LOWER(u.subscription_status) = $${params.length}`);
  }

  if (q && String(q).trim() !== "") {
    params.push(`%${String(q).trim()}%`);
    const idx = params.length;
    whereClauses.push(
      `(
        u.email ILIKE $${idx}
        OR COALESCE(u.full_name, '') ILIKE $${idx}
        OR COALESCE(emp.company_name, '') ILIKE $${idx}
        OR COALESCE(ep.profession, '') ILIKE $${idx}
        OR COALESCE(ep.location, emp.location, '') ILIKE $${idx}
      )`,
    );
  }

  const whereSql = whereClauses.join(" AND ");
  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM users u
     LEFT JOIN employee_profiles ep ON ep.user_id = u.id
     LEFT JOIN employer_profiles emp ON emp.user_id = u.id
     WHERE ${whereSql}`,
    params,
  );
  const total = countRes.rows[0]?.total || 0;
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const offset = (safePage - 1) * safeLimit;

  params.push(safeLimit, offset);
  const rowsRes = await query(
    `SELECT u.id,
            u.email,
            u.full_name,
            u.role,
            u.is_email_verified,
            u.is_suspended,
            u.suspended_at,
            u.suspended_reason,
            u.subscription_tier,
            u.subscription_status,
            u.subscription_current_period_end,
            u.created_at,
            u.updated_at,
            ep.id AS employee_profile_id,
            ep.profession,
            ep.clinical_specialty,
            ep.is_complete AS profile_is_complete,
            COALESCE(ep.verification_status, 'unverified') AS employee_verification_status,
            emp.id AS employer_profile_id,
            emp.company_name,
            emp.institution_type,
            COALESCE(ep.location, emp.location) AS location,
            COALESCE(emp.verification_status, 'unverified') AS employer_verification_status,
            (SELECT COUNT(*)::int FROM jobs j WHERE j.employer_id = u.id) AS jobs_count,
            (SELECT COUNT(*)::int FROM jobs j WHERE j.employer_id = u.id AND j.is_active = true) AS active_jobs_count,
            (SELECT COUNT(*)::int FROM applications a WHERE a.professional_id = u.id) AS applications_count
     FROM users u
     LEFT JOIN employee_profiles ep ON ep.user_id = u.id
     LEFT JOIN employer_profiles emp ON emp.user_id = u.id
     WHERE ${whereSql}
     ORDER BY u.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  const users = rowsRes.rows.map((row) => ({
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    companyName: row.company_name || null,
    displayName:
      row.role === "EMPLOYER"
        ? row.company_name || row.full_name || row.email
        : row.full_name || row.email,
    role: row.role,
    isEmailVerified: Boolean(row.is_email_verified),
    isSuspended: Boolean(row.is_suspended),
    suspendedAt: row.suspended_at || null,
    suspendedReason: row.suspended_reason || null,
    verificationStatus:
      row.role === "EMPLOYER"
        ? row.employer_verification_status
        : row.employee_verification_status,
    profession: row.profession || null,
    clinicalSpecialty: row.clinical_specialty || null,
    institutionType: row.institution_type || null,
    location: row.location || null,
    profileIsComplete: row.role === "EMPLOYEE" ? Boolean(row.profile_is_complete) : null,
    jobsCount: row.role === "EMPLOYER" ? row.jobs_count : null,
    activeJobsCount: row.role === "EMPLOYER" ? row.active_jobs_count : null,
    applicationsCount: row.role === "EMPLOYEE" ? row.applications_count : null,
    subscription: {
      tier: row.subscription_tier || "free",
      status: row.subscription_status || "none",
      currentPeriodEnd: row.subscription_current_period_end || null,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  return {
    users,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
};

const findDirectoryAccountDetail = async (userId) => {
  try {
    const res = await query(
      `SELECT u.id,
              u.email,
              u.full_name,
              u.role,
              u.is_email_verified,
              u.is_suspended,
              u.suspended_at,
              u.suspended_reason,
              u.suspended_by_admin_id,
              susp_adm.email AS suspended_by_admin_email,
              u.subscription_tier,
              u.subscription_status,
              u.subscription_current_period_end,
              u.created_at,
              u.updated_at,
              ep.id AS employee_profile_id,
              ep.profession,
              ep.highest_qualification,
              ep.clinical_specialty,
              ep.years_experience,
              ep.location AS employee_location,
              ep.work_type,
              ep.work_mode,
              ep.is_complete AS employee_is_complete,
              ep.verification_status AS employee_verification_status,
              ep.license_expiry_date,
              ep.verification_notes AS employee_verification_notes,
              ep.verified_at AS employee_verified_at,
              (ep.license_document_url IS NOT NULL) AS employee_has_license_doc,
              (ep.degree_document_url IS NOT NULL) AS employee_has_degree_doc,
              emp.id AS employer_profile_id,
              emp.company_name,
              emp.institution_type,
              emp.location AS employer_location,
              emp.verification_status AS employer_verification_status,
              emp.verification_notes AS employer_verification_notes,
              emp.verified_at AS employer_verified_at,
              (emp.license_document_url IS NOT NULL) AS employer_has_license_doc,
              (SELECT COUNT(*)::int FROM jobs j WHERE j.employer_id = u.id) AS jobs_count,
              (SELECT COUNT(*)::int FROM jobs j WHERE j.employer_id = u.id AND j.is_active = true) AS active_jobs_count,
              (SELECT COUNT(*)::int FROM applications a WHERE a.professional_id = u.id) AS applications_count,
              (SELECT COUNT(*)::int FROM saved_jobs s WHERE s.professional_id = u.id) AS saved_jobs_count,
              (SELECT COUNT(*)::int FROM conversations c WHERE c.employer_id = u.id OR c.candidate_id = u.id) AS conversations_count
       FROM users u
       LEFT JOIN users susp_adm ON susp_adm.id = u.suspended_by_admin_id
       LEFT JOIN employee_profiles ep ON ep.user_id = u.id
       LEFT JOIN employer_profiles emp ON emp.user_id = u.id
       WHERE u.id = $1 AND u.role IN ('EMPLOYEE', 'EMPLOYER')`,
      [userId],
    );
    const row = res.rows[0];
    if (!row) return null;

    const auditRes = await query(
      `SELECT id, action, actor_email, admin_role, reason, created_at
       FROM audit_logs
       WHERE target_id = $1
       ORDER BY created_at DESC
       LIMIT 10`,
      [String(userId)],
    );

    return {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      companyName: row.company_name || null,
      displayName:
        row.role === "EMPLOYER"
          ? row.company_name || row.full_name || row.email
          : row.full_name || row.email,
      role: row.role,
      isEmailVerified: Boolean(row.is_email_verified),
      isSuspended: Boolean(row.is_suspended),
      suspendedAt: row.suspended_at || null,
      suspendedReason: row.suspended_reason || null,
      suspendedByAdminEmail: row.suspended_by_admin_email || null,
      subscription: {
        tier: row.subscription_tier || "free",
        status: row.subscription_status || "none",
        currentPeriodEnd: row.subscription_current_period_end || null,
      },
      profile:
        row.role === "EMPLOYER"
          ? {
              profileId: row.employer_profile_id || null,
              companyName: row.company_name || null,
              institutionType: row.institution_type || null,
              location: row.employer_location || null,
              verificationStatus: row.employer_verification_status || "unverified",
              verificationNotes: row.employer_verification_notes || null,
              verifiedAt: row.employer_verified_at || null,
              hasLicenseDocument: Boolean(row.employer_has_license_doc),
            }
          : {
              profileId: row.employee_profile_id || null,
              profession: row.profession || null,
              highestQualification: row.highest_qualification || null,
              clinicalSpecialty: row.clinical_specialty || null,
              yearsExperience: row.years_experience !== null ? Number(row.years_experience) : null,
              location: row.employee_location || null,
              workType: row.work_type || null,
              workMode: row.work_mode || null,
              isComplete: Boolean(row.employee_is_complete),
              verificationStatus: row.employee_verification_status || "unverified",
              licenseExpiryDate: row.license_expiry_date || null,
              verificationNotes: row.employee_verification_notes || null,
              verifiedAt: row.employee_verified_at || null,
              hasLicenseDocument: Boolean(row.employee_has_license_doc),
              hasDegreeDocument: Boolean(row.employee_has_degree_doc),
            },
      metrics: {
        jobsCount: row.jobs_count,
        activeJobsCount: row.active_jobs_count,
        applicationsCount: row.applications_count,
        savedJobsCount: row.saved_jobs_count,
        conversationsCount: row.conversations_count,
      },
      recentAuditEvents: auditRes.rows,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  } catch (err) {
    if (err.code === "22P02") return null;
    throw err;
  }
};

const lockUserById = async (userId, dbClient) => {
  try {
    const res = await dbClient.query(
      `SELECT id, email, full_name, role, is_suspended, suspended_at, suspended_reason, suspended_by_admin_id
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [userId],
    );
    return res.rows[0] || null;
  } catch (err) {
    if (err.code === "22P02") return null;
    throw err;
  }
};

const setUserSuspensionState = async (
  userId,
  { isSuspended, reason = null, adminUserId = null },
  dbClient,
) => {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const res = isSuspended
    ? await exec(
        `UPDATE users
         SET is_suspended = true,
             suspended_at = NOW(),
             suspended_reason = $1,
             suspended_by_admin_id = $2,
             updated_at = NOW()
         WHERE id = $3
         RETURNING ${PUBLIC_COLUMNS}, suspended_at, suspended_reason, suspended_by_admin_id`,
        [reason, adminUserId, userId],
      )
    : await exec(
        `UPDATE users
         SET is_suspended = false,
             suspended_at = NULL,
             suspended_reason = NULL,
             suspended_by_admin_id = NULL,
             updated_at = NOW()
         WHERE id = $1
         RETURNING ${PUBLIC_COLUMNS}, suspended_at, suspended_reason, suspended_by_admin_id`,
        [userId],
      );
  return res.rows[0] || null;
};

module.exports = {
  createWithProfile,
  findByEmail,
  findById,
  findByIdWithPassword,
  findAuthStatusById,
  findAdminAuthById,
  createAdminUser,
  findAdminById,
  searchAdminUsers,
  setAdminStatus,
  countActiveSuperAdmins,
  listDirectoryUsers,
  findDirectoryAccountDetail,
  lockAdminUsers,
  lockUserById,
  setUserSuspensionState,
  updateAdminRole,
  updateById,
  setResetToken,
  findByValidResetToken,
  updatePassword,
  setEmailVerificationOtp,
  verifyEmailWithOtp,
  clearEmailVerificationOtp,
};
