const { pool, query } = require("../config/db");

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
       RETURNING id, email, full_name, role, created_at, updated_at`,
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

const findByEmail = async (email) => {
  const result = await query(`SELECT * FROM users WHERE email = $1`, [email]);
  return result.rows[0] || null;
};

const findById = async (userId) => {
  const result = await query(
    `SELECT id, email, full_name, role FROM users WHERE id = $1`,
    [userId],
  );
  return result.rows[0] || null;
};

module.exports = {
  createWithProfile,
  findByEmail,
  findById,
};
