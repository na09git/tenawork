const { pool } = require("../config/db");

const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

exports.findAll = async ({ q = "", days = null, sort = "newest" } = {}) => {
  const params = [];
  const where = [];
  if (q) {
    params.push(`%${q}%`);
    where.push(`(title ILIKE $${params.length} OR message ILIKE $${params.length})`);
  }
  if (days) {
    params.push(days);
    where.push(`created_at >= NOW() - ($${params.length} * INTERVAL '1 day')`);
  }
  const direction = sort === "oldest" ? "ASC" : "DESC";
  const sql = `SELECT * FROM announcements${where.length ? ` WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at ${direction}`;
  return (await pool.query(sql, params)).rows;
};

exports.countAll = async () => Number((await pool.query("SELECT COUNT(*) AS count FROM announcements")).rows[0].count);

exports.create = ({ title, message }) =>
  one("INSERT INTO announcements (title, message) VALUES ($1, $2) RETURNING *", [title, message]);

exports.update = (id, { title, message }) =>
  one("UPDATE announcements SET title = $1, message = $2 WHERE id = $3 RETURNING *", [title, message, id]);

exports.remove = (id) => one("DELETE FROM announcements WHERE id = $1 RETURNING id", [id]);
