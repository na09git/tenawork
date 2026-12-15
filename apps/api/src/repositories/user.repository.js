const { pool, query } = require("../config/db");

const PUBLIC_COLUMNS = `id, email, full_name, role, admin_role, photo, is_email_verified, created_at, updated_at`;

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

const setResetToken = async (userId, token, expiry) => {
  await query(
    `UPDATE users
     SET password_reset_token = $1, password_reset_token_expiry = $2
     WHERE id = $3`,
    [token, expiry, userId],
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
  await query(
    `UPDATE users
     SET email_verification_code = $1,
         email_verification_expires = $2,
         updated_at = NOW()
     WHERE id = $3`,
    [code, expiresAt, userId],
  );
};

const verifyEmailWithOtp = async (userId, code) => {
  const result = await query(
    `UPDATE users
     SET is_email_verified = true,
         email_verification_code = NULL,
         email_verification_expires = NULL,
         updated_at = NOW()
     WHERE id = $1
       AND email_verification_code = $2
       AND email_verification_expires > NOW()
     RETURNING ${PUBLIC_COLUMNS}`,
    [userId, code],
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

const listAdminUsers = async () => {
  const result = await query(
    `SELECT id, email, full_name, role, admin_role, created_at, updated_at
     FROM users
     WHERE role = 'ADMIN'
     ORDER BY created_at ASC`,
  );
  return result.rows;
};

const lockAdminUsers = async (client) => {
  const result = await client.query(
    `SELECT id, email, full_name, role, admin_role
     FROM users
     WHERE role = 'ADMIN'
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
     WHERE id = $2 AND role = 'ADMIN'
     RETURNING id, email, full_name, role, admin_role, created_at, updated_at`,
    [adminRole ?? null, userId],
  );
  return result.rows[0] || null;
};

module.exports = {
  createWithProfile,
  findByEmail,
  findById,
  findAdminAuthById,
  listAdminUsers,
  lockAdminUsers,
  updateAdminRole,
  updateById,
  setResetToken,
  findByValidResetToken,
  updatePassword,
  setEmailVerificationOtp,
  verifyEmailWithOtp,
};