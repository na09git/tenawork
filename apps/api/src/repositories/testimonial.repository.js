const { pool } = require("../config/db");

const one = async (sql, params) => (await pool.query(sql, params)).rows[0] || null;

exports.isEligible = async (userId) => {
  const result = await pool.query(
    `SELECT EXISTS (
       SELECT 1 FROM applications
       WHERE professional_id = $1
         AND status::text IN ('ACCEPTED', 'HIRED')
     ) AS eligible`,
    [userId],
  );
  return result.rows[0]?.eligible === true;
};

exports.create = ({ userId, role, quote, consent }) =>
  one(
    `INSERT INTO testimonials (user_id, role, quote, consent)
     VALUES ($1, $2, $3, $4)
     RETURNING id, role, quote, consent, status, created_at, updated_at`,
    [userId, role, quote, consent],
  );

exports.findByUserId = (userId) =>
  one(
    `SELECT id, role, quote, consent, status, created_at, updated_at
     FROM testimonials WHERE user_id = $1`,
    [userId],
  );

exports.updateByUserId = (userId, { role, quote, consent }) =>
  one(
    `UPDATE testimonials
     SET role = $2, quote = $3, consent = $4, status = 'pending', updated_at = NOW()
     WHERE user_id = $1
     RETURNING id, role, quote, consent, status, created_at, updated_at`,
    [userId, role, quote, consent],
  );

exports.removeByUserId = async (userId) =>
  Boolean(await one("DELETE FROM testimonials WHERE user_id = $1 RETURNING id", [userId]));

exports.findApproved = async () =>
  (await pool.query(
    `SELECT t.id, u.full_name AS name, t.role, t.quote
     FROM testimonials t
     JOIN users u ON u.id = t.user_id
     WHERE t.status = 'approved'
     ORDER BY t.created_at DESC`,
  )).rows;

exports.findAll = async (status) => {
  const params = [];
  const where = status ? "WHERE t.status = $1" : "";
  if (status) params.push(status);
  return (await pool.query(
    `SELECT t.id, u.full_name AS name, t.role, t.quote, t.consent,
            t.status, t.created_at, t.updated_at
     FROM testimonials t
     JOIN users u ON u.id = t.user_id
     ${where}
     ORDER BY t.created_at DESC`,
    params,
  )).rows;
};

exports.setStatus = (id, status) =>
  one(
    `UPDATE testimonials SET status = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, role, quote, consent, status, created_at, updated_at`,
    [id, status],
  );

exports.removeById = async (id) =>
  Boolean(await one("DELETE FROM testimonials WHERE id = $1 RETURNING id", [id]));
