const { pool, query } = require("../config/db");

const listForTarget = async ({ targetType, targetId, limit = 20 } = {}, client = pool) => {
  const result = await client.query(
    `SELECT id, action, actor_email, admin_role, reason, created_at
     FROM audit_logs
     WHERE target_type = $1 AND target_id = $2
     ORDER BY created_at DESC
     LIMIT $3`,
    [targetType, String(targetId), limit],
  );
  return result.rows;
};

const insertAuditLog = async (
  {
    actorId,
    actorEmail,
    actorRole,
    adminRole,
    action,
    targetType,
    targetId,
    beforeValue,
    afterValue,
    reason,
    ipAddress,
    sessionId,
  },
  dbClient = null,
) => {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const result = await exec(
    `INSERT INTO audit_logs (
       actor_id,
       actor_email,
       actor_role,
       admin_role,
       action,
       target_type,
       target_id,
       before_value,
       after_value,
       reason,
       ip_address,
       session_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10, $11, $12)
     RETURNING id, actor_id, actor_email, actor_role, admin_role, action, target_type, target_id,
               before_value, after_value, reason, ip_address, session_id, created_at`,
    [
      actorId || null,
      actorEmail || null,
      actorRole || "UNKNOWN",
      adminRole || null,
      action,
      targetType,
      String(targetId),
      beforeValue !== undefined && beforeValue !== null
        ? JSON.stringify(beforeValue)
        : null,
      afterValue !== undefined && afterValue !== null
        ? JSON.stringify(afterValue)
        : null,
      reason ?? null,
      ipAddress || null,
      sessionId || null,
    ],
  );
  return result.rows[0] || null;
};

const listAuditLogs = async ({
  actorId,
  action,
  targetType,
  targetId,
  q,
  from,
  to,
  page = 1,
  limit = 25,
} = {}) => {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
  const offset = (safePage - 1) * safeLimit;

  const params = [];
  const clauses = ["1=1"];

  if (actorId) {
    params.push(String(actorId).trim());
    clauses.push(`actor_id::text = $${params.length}`);
  }
  if (action) {
    params.push(String(action).trim());
    clauses.push(`action = $${params.length}`);
  }
  if (targetType) {
    params.push(String(targetType).trim());
    clauses.push(`target_type = $${params.length}`);
  }
  if (targetId) {
    params.push(String(targetId).trim());
    clauses.push(`target_id = $${params.length}`);
  }
  if (from) {
    params.push(new Date(from));
    clauses.push(`created_at >= $${params.length}`);
  }
  if (to) {
    params.push(new Date(to));
    clauses.push(`created_at <= $${params.length}`);
  }
  if (q && String(q).trim()) {
    params.push(`%${String(q).trim()}%`);
    clauses.push(
      `(COALESCE(actor_email, '') ILIKE $${params.length} OR action ILIKE $${params.length} OR target_type ILIKE $${params.length} OR target_id ILIKE $${params.length} OR COALESCE(reason, '') ILIKE $${params.length})`,
    );
  }

  const whereSql = clauses.join(" AND ");

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT id, actor_id, actor_email, actor_role, admin_role, action,
              target_type, target_id, before_value, after_value, reason,
              ip_address, session_id, created_at
       FROM audit_logs
       WHERE ${whereSql}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, safeLimit, offset],
    ),
    query(
      `SELECT COUNT(*)::int AS total
       FROM audit_logs
       WHERE ${whereSql}`,
      params,
    ),
  ]);

  const total = countRes.rows[0]?.total || 0;
  return {
    logs: rowsRes.rows,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
};

module.exports = {
  insertAuditLog,
  listAuditLogs,
  listForTarget,
};
