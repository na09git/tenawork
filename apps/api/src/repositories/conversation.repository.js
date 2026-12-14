const { query, pool } = require("../config/db");

let cachedSenderRoleUsesEnum = null;

async function resolveDbSenderRole(senderRole) {
  if (cachedSenderRoleUsesEnum === null) {
    try {
      const res = await query(
        `SELECT udt_name
         FROM information_schema.columns
         WHERE table_name = 'messages' AND column_name = 'sender_role'
         LIMIT 1`,
      );
      cachedSenderRoleUsesEnum = res.rows[0]?.udt_name === "user_role";
    } catch {
      cachedSenderRoleUsesEnum = false;
    }
  }

  if (!cachedSenderRoleUsesEnum) return senderRole;
  return String(senderRole).toLowerCase() === "employer"
    ? "EMPLOYER"
    : "EMPLOYEE";
}

const findById = async (conversationId) => {
  try {
    const result = await query(`SELECT * FROM conversations WHERE id = $1`, [
      conversationId,
    ]);
    return result.rows[0] || null;
  } catch (err) {
    if (err.code === "22P02") return null;
    throw err;
  }
};

const createOrUpdateWithInitialMessage = async ({
  employerId,
  candidateId,
  jobId,
  senderRole,
  body,
}) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existing = await client.query(
      `SELECT * FROM conversations
       WHERE employer_id = $1
         AND candidate_id = $2
         AND (($3::uuid IS NULL AND job_id IS NULL) OR job_id = $3::uuid)
       LIMIT 1`,
      [employerId, candidateId, jobId || null],
    );

    let conversation;

    if (existing.rows.length > 0) {
      const updated = await client.query(
        `UPDATE conversations
         SET last_message_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [existing.rows[0].id],
      );
      conversation = updated.rows[0];
    } else {
      const created = await client.query(
        `INSERT INTO conversations (employer_id, candidate_id, job_id, last_message_at)
         VALUES ($1, $2, $3, NOW())
         RETURNING *`,
        [employerId, candidateId, jobId || null],
      );
      conversation = created.rows[0];
    }

    const dbSenderRole = await resolveDbSenderRole(senderRole);
    const msgRes = await client.query(
      `INSERT INTO messages (conversation_id, sender_id, sender_role, body)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [conversation.id, employerId, dbSenderRole, body],
    );

    await client.query("COMMIT");

    return {
      conversation,
      message: msgRes.rows[0],
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

const findAllByUser = async (userId, role) => {
  const isEmployer = role === "EMPLOYER";
  const participantField = isEmployer ? "c.employer_id" : "c.candidate_id";
  const otherField = isEmployer ? "c.candidate_id" : "c.employer_id";

  const result = await query(
    `SELECT
      c.id,
      c.job_id,
      c.employer_id,
      c.candidate_id,
      c.last_message_at,
      c.created_at,
      ou.id AS other_id,
      ou.full_name AS other_full_name,
      ou.role AS other_role,
      ou.email AS other_email,
      EXISTS (
        SELECT 1
        FROM applications a
        JOIN jobs aj ON aj.id = a.job_id
        WHERE aj.employer_id = c.employer_id
          AND a.professional_id = c.candidate_id
      ) AS candidate_has_applied,
      j.title AS job_title,
      lm.body AS last_message_body,
      lm.sender_role AS last_message_role,
      (
        SELECT COUNT(*)
        FROM messages m2
        WHERE m2.conversation_id = c.id
          AND m2.sender_id <> $1
          AND m2.read_at IS NULL
      ) AS unread_count
    FROM conversations c
    JOIN users ou ON ou.id = ${otherField}
    LEFT JOIN jobs j ON j.id = c.job_id
    LEFT JOIN LATERAL (
      SELECT body, sender_role
      FROM messages
      WHERE conversation_id = c.id
      ORDER BY created_at DESC
      LIMIT 1
    ) lm ON TRUE
    WHERE ${participantField} = $1
    ORDER BY c.last_message_at DESC NULLS LAST`,
    [userId],
  );

  return result.rows;
};

const findMessagesPaginated = async (conversationId, { limit, offset }) => {
  const [msgRes, countRes] = await Promise.all([
    query(
      `SELECT m.*, u.full_name AS sender_full_name, u.email AS sender_email
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = $1
       ORDER BY m.created_at ASC
       LIMIT $2 OFFSET $3`,
      [conversationId, limit, offset],
    ),
    query(
      `SELECT COUNT(*)
       FROM messages
       WHERE conversation_id = $1`,
      [conversationId],
    ),
  ]);

  return {
    rows: msgRes.rows,
    total: parseInt(countRes.rows[0].count, 10),
  };
};

const addMessage = async ({ conversationId, senderId, senderRole, body }) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const dbSenderRole = await resolveDbSenderRole(senderRole);
    const msgRes = await client.query(
      `INSERT INTO messages (conversation_id, sender_id, sender_role, body)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [conversationId, senderId, dbSenderRole, body],
    );

    await client.query(
      `UPDATE conversations
       SET last_message_at = NOW()
       WHERE id = $1`,
      [conversationId],
    );

    await client.query("COMMIT");
    return msgRes.rows[0];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

const markMessagesAsRead = async (conversationId, readerId) => {
  await query(
    `UPDATE messages
     SET read_at = NOW()
     WHERE conversation_id = $1
       AND sender_id <> $2
       AND read_at IS NULL`,
    [conversationId, readerId],
  );
};

module.exports = {
  findById,
  createOrUpdateWithInitialMessage,
  findAllByUser,
  findMessagesPaginated,
  addMessage,
  markMessagesAsRead,
};
