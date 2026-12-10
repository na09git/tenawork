const { pool, query } = require("../config/db");

const createWithProfile = async ({ email, hashedPassword, role }) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userResult = await client.query(
      `INSERT INTO users (email, password, role) 
       VALUES ($1, $2, $3) 
       RETURNING id, email, role, created_at, updated_at`,
      [email, hashedPassword, role],
    );
    const user = userResult.rows[0];

    if (role === "EMPLOYEE") {
      await client.query(
        `INSERT INTO employee_profiles (user_id) VALUES ($1)`,
        [user.id],
      );
    } else if (role === "EMPLOYER") {
      await client.query(
        `INSERT INTO employer_profiles (user_id) VALUES ($1)`,
        [user.id],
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
    `SELECT id, email, role FROM users WHERE id = $1`,
    [userId],
  );
  return result.rows[0] || null;
};

module.exports = {
  createWithProfile,
  findByEmail,
  findById,
};
