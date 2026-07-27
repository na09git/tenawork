const { query, pool } = require("../config/db");

// ---------------------------------------------------------------------------
// Helper: assert the caller is a participant in the conversation.
// Returns the conversation row if OK, throws 403 otherwise.
// ---------------------------------------------------------------------------
async function assertParticipant(conversationId, userId) {
  const res = await query(
    `SELECT * FROM conversations WHERE id = $1`,
    [conversationId]
  );
  if (res.rows.length === 0) return null;
  const conv = res.rows[0];
  if (conv.employer_id !== userId && conv.candidate_id !== userId) return false;
  return conv;
}

// ---------------------------------------------------------------------------
// POST /api/conversations
// Body: { candidateId, jobId?, message }
// candidateId must be the candidate's users.id (not their profile row id).
// Employer starts a conversation (or reuses an existing thread).
// ---------------------------------------------------------------------------
const startConversation = async (req, res, next) => {
  try {
    if (req.user.role !== "EMPLOYER") {
      return res.status(403).json({ success: false, error: "Only employers can start conversations" });
    }

    const employerId = req.user.id;
    const { candidateId, jobId, message } = req.body;

    if (!candidateId || !message?.trim()) {
      return res.status(400).json({ success: false, error: "candidateId and message are required" });
    }

    // Verify the candidate exists as a user (guards against profile-id being
    // passed instead of user-id, which would cause an FK violation).
    const userCheck = await query(
      `SELECT id FROM users WHERE id = $1`,
      [candidateId]
    );
    if (userCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Candidate not found. Make sure candidateId is the candidate's user ID.",
      });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Check for an existing conversation first (avoids any unique-constraint
      // complexity with nullable job_id).
      const existing = await client.query(
        `SELECT * FROM conversations
         WHERE employer_id = $1
           AND candidate_id = $2
           AND (
             ($3::uuid IS NULL AND job_id IS NULL)
             OR job_id = $3::uuid
           )
         LIMIT 1`,
        [employerId, candidateId, jobId || null]
      );

      let conversation;
      if (existing.rows.length > 0) {
        // Reuse the existing thread — just update last_message_at
        conversation = existing.rows[0];
        await client.query(
          `UPDATE conversations SET last_message_at = NOW() WHERE id = $1`,
          [conversation.id]
        );
        conversation.last_message_at = new Date().toISOString();
      } else {
        // Create a fresh conversation
        const convRes = await client.query(
          `INSERT INTO conversations (employer_id, candidate_id, job_id, last_message_at)
           VALUES ($1, $2, $3, NOW())
           RETURNING *`,
          [employerId, candidateId, jobId || null]
        );
        conversation = convRes.rows[0];
      }

      // Insert the message — use req.user.role directly ('EMPLOYER') so it
      // matches the existing user_role enum type on the sender_role column.
      const msgRes = await client.query(
        `INSERT INTO messages (conversation_id, sender_id, sender_role, body)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [conversation.id, employerId, req.user.role, message.trim()]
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
  } catch (error) {
    next(error);
  }
};


// ---------------------------------------------------------------------------
// GET /api/conversations
// Returns all conversations for the current user (employer or candidate),
// with other participant name, last message preview, and unread count.
// ---------------------------------------------------------------------------
const getConversations = async (req, res, next) => {
  try {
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
         -- Other participant info
         ou.id    AS other_id,
         ou.email AS other_email,
         -- Job title (if linked)
         j.title       AS job_title,
         -- Last message preview
         lm.body       AS last_message_body,
         lm.sender_role AS last_message_role,
         -- Unread count (messages not sent by me and not yet read)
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
      [userId]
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

    res.json({ success: true, data: formatted });
  } catch (error) {
    next(error);
  }
};

// ---------------------------------------------------------------------------
// GET /api/conversations/:id/messages
// Paginated messages for a thread. Oldest-to-newest.
// ---------------------------------------------------------------------------
const getMessages = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 50);
    const offset = (page - 1) * limit;

    const conv = await assertParticipant(id, userId);
    if (conv === null) {
      return res.status(404).json({ success: false, error: "Conversation not found" });
    }
    if (conv === false) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }

    const [msgRes, countRes] = await Promise.all([
      query(
        `SELECT m.*,
                u.email AS sender_email
         FROM messages m
         JOIN users u ON u.id = m.sender_id
         WHERE m.conversation_id = $1
         ORDER BY m.created_at ASC
         LIMIT $2 OFFSET $3`,
        [id, limit, offset]
      ),
      query(`SELECT COUNT(*) FROM messages WHERE conversation_id = $1`, [id]),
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
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

// ---------------------------------------------------------------------------
// POST /api/conversations/:id/messages
// Send a reply in an existing thread.
// ---------------------------------------------------------------------------
const sendMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const role = req.user.role;
    const { message } = req.body;

    if (!message?.trim()) {
      return res.status(400).json({ success: false, error: "message is required" });
    }

    const conv = await assertParticipant(id, userId);
    if (conv === null) {
      return res.status(404).json({ success: false, error: "Conversation not found" });
    }
    if (conv === false) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }

    // Use req.user.role directly — it's already the correct enum value
    // ('EMPLOYER' or 'PROFESSIONAL') and avoids the user_role enum conflict.
    const senderRole = role;

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const msgRes = await client.query(
        `INSERT INTO messages (conversation_id, sender_id, sender_role, body)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [id, userId, senderRole, message.trim()]
      );

      await client.query(
        `UPDATE conversations SET last_message_at = NOW() WHERE id = $1`,
        [id]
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
  } catch (error) {
    next(error);
  }
};

// ---------------------------------------------------------------------------
// PATCH /api/conversations/:id/read
// Mark all messages in this thread (sent by the other party) as read.
// ---------------------------------------------------------------------------
const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const conv = await assertParticipant(id, userId);
    if (conv === null) {
      return res.status(404).json({ success: false, error: "Conversation not found" });
    }
    if (conv === false) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }

    await query(
      `UPDATE messages
       SET read_at = NOW()
       WHERE conversation_id = $1
         AND sender_id <> $2
         AND read_at IS NULL`,
      [id, userId]
    );

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  startConversation,
  getConversations,
  getMessages,
  sendMessage,
  markAsRead,
};
