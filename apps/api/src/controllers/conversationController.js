const { query, pool } = require("../config/db");
const catchAsync = require("../utils/catchAsync");
const APiError = require("../utils/apiError");

const assertParticipant = async (conversationId, userId) => {
  const res = await query(`SELECT * FROM conversations WHERE id = $1`, [
    conversationId,
  ]);

  if (res.rows.length === 0) {
    throw new ApiError(404, "Conversation not found");
  }

  const conv = res.rows[0];

  if (conv.employer_id !== userId && conv.candidate_id !== userId) {
    throw new ApiError(
      403,
      "You are not authorized to access this conversation",
    );
  }

  return conv;
};

// POST /api/conversations
const startConversation = catchAsync(async (req, res, next) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError(403, "Only employers can start conversations");
  }

  const employerId = req.user.id;
  const { candidateId, jobId, message } = req.body;

  if (!candidateId || !message?.trim()) {
    throw new ApiError(400, "candidateId and message are required");
  }

  const userCheck = await query(`SELECT id FROM users WHERE id = $1`, [
    candidateId,
  ]);

  if (userCheck.rows.length === 0) {
    throw new ApiError(
      400,
      "Candidate not found. Make sure candidateId is the candidate's user ID.",
    );
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existing = await client.query(
      `SELECT * FROM conversations
       WHERE employer_id = $1
       AND candidate_id = $2
       AND (
         ($3::uuid IS NULL AND job_id IS NULL)
         OR job_id = $3::uuid
       )
       LIMIT 1`,
      [employerId, candidateId, jobId || null],
    );

    let conversation;

    if (existing.rows.length > 0) {
      conversation = existing.rows[0];

      await client.query(
        `UPDATE conversations
         SET last_message_at = NOW()
         WHERE id = $1`,
        [conversation.id],
      );

      conversation.last_message_at = new Date().toISOString();
    } else {
      const convRes = await client.query(
        `INSERT INTO conversations
         (employer_id, candidate_id, job_id, last_message_at)
         VALUES ($1, $2, $3, NOW())
         RETURNING *`,
        [employerId, candidateId, jobId || null],
      );

      conversation = convRes.rows[0];
    }

    const msgRes = await client.query(
      `INSERT INTO messages
       (conversation_id, sender_id, sender_role, body)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [conversation.id, employerId, req.user.role, message.trim()],
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      data: {
        conversation,
        message: msgRes.rows[0],
      },
    });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
});

// GET /api/conversations
const getConversations = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const role = req.user.role;

  let participantField, otherField;

  if (role === "EMPLOYER") {
    participantField = "c.employer_id";
    otherField = "c.candidate_id";
  } else {
    participantField = "c.candidate_id";
    otherField = "c.employer_id";
  }

  const result = await query(
    `SELECT
      c.id,
      c.job_id,
      c.employer_id,
      c.candidate_id,
      c.last_message_at,
      c.created_at,
      ou.id AS other_id,
      ou.email AS other_email,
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

  const formatted = result.rows.map((row) => ({
    id: row.id,
    jobId: row.job_id,
    jobTitle: row.job_title || null,
    employerId: row.employer_id,
    candidateId: row.candidate_id,
    lastMessageAt: row.last_message_at,
    createdAt: row.created_at,
    otherParticipant: {
      id: row.other_id,
      email: row.other_email,
      displayName: row.other_email?.split("@")[0] || "Unknown",
    },
    lastMessagePreview: row.last_message_body
      ? row.last_message_body.substring(0, 100)
      : null,
    lastMessageRole: row.last_message_role || null,
    unreadCount: parseInt(row.unread_count, 10),
  }));

  res.json({
    success: true,
    data: formatted,
  });
});

// GET /api/conversations/:id/messages
const getMessages = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const userId = req.user.id;

  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 50);
  const offset = (page - 1) * limit;

  await assertParticipant(id, userId);

  const [msgRes, countRes] = await Promise.all([
    query(
      `SELECT m.*, u.email AS sender_email
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = $1
       ORDER BY m.created_at ASC
       LIMIT $2 OFFSET $3`,
      [id, limit, offset],
    ),

    query(
      `SELECT COUNT(*)
       FROM messages
       WHERE conversation_id = $1`,
      [id],
    ),
  ]);

  const total = parseInt(countRes.rows[0].count, 10);

  const formatted = msgRes.rows.map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    senderRole: row.sender_role,
    senderName: row.sender_email?.split("@")[0] || "User",
    body: row.body,
    readAt: row.read_at,
    createdAt: row.created_at,
    isOwn: row.sender_id === userId,
  }));

  res.json({
    success: true,
    data: formatted,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
});

// POST /api/conversations/:id/messages
const sendMessage = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const userId = req.user.id;
  const role = req.user.role;
  const { message } = req.body;

  if (!message?.trim()) {
    throw new ApiError(400, "message is required");
  }

  await assertParticipant(id, userId);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const msgRes = await client.query(
      `INSERT INTO messages
       (conversation_id, sender_id, sender_role, body)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [id, userId, role, message.trim()],
    );

    await client.query(
      `UPDATE conversations
       SET last_message_at = NOW()
       WHERE id = $1`,
      [id],
    );

    await client.query("COMMIT");

    const msg = msgRes.rows[0];

    res.status(201).json({
      success: true,
      data: {
        id: msg.id,
        conversationId: msg.conversation_id,
        senderId: msg.sender_id,
        senderRole: msg.sender_role,
        body: msg.body,
        readAt: msg.read_at,
        createdAt: msg.created_at,
        isOwn: true,
      },
    });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
});

// PATCH /api/conversations/:id/read
const markAsRead = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const userId = req.user.id;

  await assertParticipant(id, userId);

  await query(
    `UPDATE messages
     SET read_at = NOW()
     WHERE conversation_id = $1
     AND sender_id <> $2
     AND read_at IS NULL`,
    [id, userId],
  );

  res.json({
    success: true,
    message: "Messages marked as read",
  });
});

module.exports = {
  startConversation,
  getConversations,
  getMessages,
  sendMessage,
  markAsRead,
};
