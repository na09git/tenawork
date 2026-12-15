const { query } = require("../config/db");

const createNotification = async (
  { userId, type = "system", title, message, link = null, metadata = null },
  dbClient = null,
) => {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const result = await exec(
    `INSERT INTO notifications (user_id, type, title, message, link, metadata)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     RETURNING id, user_id, type, title, message, link, metadata, is_read, created_at`,
    [
      userId,
      String(type).slice(0, 64),
      String(title).slice(0, 255),
      String(message),
      link || null,
      metadata ? JSON.stringify(metadata) : null,
    ],
  );
  return result.rows[0];
};

const listForUser = async (userId, { unreadOnly = false, limit = 20 } = {}) => {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const unreadWhere = unreadOnly ? "AND is_read = false" : "";
  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT id, user_id, type, title, message, link, metadata, is_read, created_at
       FROM notifications
       WHERE user_id = $1 ${unreadWhere}
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, safeLimit],
    ),
    query(
      `SELECT COUNT(*)::int AS unread_count
       FROM notifications
       WHERE user_id = $1 AND is_read = false`,
      [userId],
    ),
  ]);

  return {
    notifications: rowsRes.rows,
    unreadCount: countRes.rows[0]?.unread_count || 0,
  };
};

const markAsRead = async (notificationId, userId) => {
  try {
    const result = await query(
      `UPDATE notifications
       SET is_read = true
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, type, title, message, link, metadata, is_read, created_at`,
      [notificationId, userId],
    );
    return result.rows[0] || null;
  } catch (err) {
    if (err.code === "22P02") return null;
    throw err;
  }
};

const markAllAsRead = async (userId) => {
  await query(
    `UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false`,
    [userId],
  );
};

module.exports = {
  createNotification,
  listForUser,
  markAsRead,
  markAllAsRead,
};
