const Conversation = require("../repositories/conversation.repository");
const User = require("../repositories/user.repository");
const Job = require("../repositories/job.repository");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

const MAX_MESSAGE_LENGTH = 2000;

const validateMessageText = (rawMessage) => {
  if (typeof rawMessage !== "string" || !rawMessage.trim()) {
    throw new ApiError("Message cannot be empty", 400);
  }
  const trimmed = rawMessage.trim();
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new ApiError(
      `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer`,
      400,
    );
  }
  return trimmed;
};

const toMessageSenderRole = (role) =>
  role === "EMPLOYER" ? "employer" : "candidate";

const assertParticipant = async (conversationId, userId) => {
  const conv = await Conversation.findById(conversationId);

  if (!conv) {
    throw new ApiError("Conversation not found", 404);
  }

  if (conv.employer_id !== userId && conv.candidate_id !== userId) {
    throw new ApiError(
      "You are not authorized to access this conversation",
      403,
    );
  }

  return conv;
};

const startConversation = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError("Only employers can start conversations", 403);
  }

  const { candidateId, jobId, message } = req.body || {};

  if (!candidateId) {
    throw new ApiError("candidateId and message are required", 400);
  }
  const cleanMessage = validateMessageText(message);

  let candidate;
  try {
    candidate = await User.findById(candidateId);
  } catch (err) {
    if (err.code === "22P02") candidate = null;
    else throw err;
  }

  if (!candidate) {
    throw new ApiError(
      "Candidate not found. Make sure candidateId is the candidate's user ID.",
      400,
    );
  }
  if (candidate.role !== "EMPLOYEE") {
    throw new ApiError(
      "Conversations can only be started with EMPLOYEE candidates",
      400,
    );
  }

  if (jobId) {
    let job;
    try {
      job = await Job.findById(jobId);
    } catch (err) {
      if (err.code === "22P02") job = null;
      else throw err;
    }
    if (!job) {
      throw new ApiError("Job not found", 404);
    }
    if (String(job.employer_id) !== String(req.user.id)) {
      throw new ApiError("Forbidden: you do not own this job", 403);
    }
  }

  const data = await Conversation.createOrUpdateWithInitialMessage({
    employerId: req.user.id,
    candidateId,
    jobId,
    senderRole: toMessageSenderRole(req.user.role),
    body: cleanMessage,
  });

  res.status(201).json({
    success: true,
    data,
  });
});

const formatParticipantName = (fullName, role) => {
  if (fullName && String(fullName).trim()) {
    return String(fullName).trim();
  }
  const normalizedRole = String(role || "").toLowerCase();
  if (normalizedRole === "employer") return "Healthcare employer";
  return "Healthcare professional";
};

const getConversations = catchAsync(async (req, res) => {
  const rows = await Conversation.findAllByUser(req.user.id, req.user.role);

  const formatted = rows.map((row) => {
    const canSeeEmail =
      req.user.role === "EMPLOYER" && Boolean(row.candidate_has_applied);

    return {
      id: row.id,
      jobId: row.job_id,
      jobTitle: row.job_title || null,
      employerId: row.employer_id,
      candidateId: row.candidate_id,
      lastMessageAt: row.last_message_at,
      createdAt: row.created_at,
      otherParticipant: {
        id: row.other_id,
        ...(canSeeEmail && row.other_email ? { email: row.other_email } : {}),
        displayName: formatParticipantName(row.other_full_name, row.other_role),
      },
      lastMessagePreview: row.last_message_body
        ? row.last_message_body.substring(0, 100)
        : null,
      lastMessageRole: row.last_message_role || null,
      unreadCount: parseInt(row.unread_count, 10),
    };
  });

  res.json({
    success: true,
    data: formatted,
  });
});

const getMessages = catchAsync(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, parseInt(req.query.limit, 10) || 50);
  const offset = (page - 1) * limit;

  await assertParticipant(id, userId);

  const { rows, total } = await Conversation.findMessagesPaginated(id, {
    limit,
    offset,
  });

  const formatted = rows.map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    senderRole: row.sender_role,
    senderName: formatParticipantName(row.sender_full_name, row.sender_role),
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

const sendMessage = catchAsync(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const cleanMessage = validateMessageText(req.body?.message);

  await assertParticipant(id, userId);

  const msg = await Conversation.addMessage({
    conversationId: id,
    senderId: userId,
    senderRole: toMessageSenderRole(req.user.role),
    body: cleanMessage,
  });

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
});

const markAsRead = catchAsync(async (req, res) => {
  const { id } = req.params;

  await assertParticipant(id, req.user.id);
  await Conversation.markMessagesAsRead(id, req.user.id);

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
