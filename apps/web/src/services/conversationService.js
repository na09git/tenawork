/**
 * conversationService — API calls for the two-way messaging system.
 *
 * All endpoints require an authenticated user (JWT in localStorage).
 * Role enforcement is on the server side; these are thin axios wrappers.
 */
import api from "@/lib/axios";

/**
 * Start a new conversation (or reuse an existing thread) and send the
 * first message. Employer-only endpoint.
 * @param {{ candidateId: string, jobId?: string, message: string }} payload
 * @returns {{ conversation: object, message: object }}
 */
export const startConversation = async (payload) => {
  const res = await api.post("/api/conversations", payload);
  return res.data.data;
};

/**
 * List all conversations for the current user (employer or candidate).
 * Sorted by most recent activity. Each item includes unread count.
 * @returns {Array}
 */
export const getConversations = async () => {
  const res = await api.get("/api/conversations");
  return res.data.data;
};

/**
 * Fetch paginated messages for a thread, oldest-to-newest.
 * @param {string} conversationId
 * @param {{ page?: number, limit?: number }} [opts]
 * @returns {{ data: Array, pagination: object }}
 */
export const getMessages = async (conversationId, opts = {}) => {
  const params = new URLSearchParams();
  if (opts.page) params.set("page", opts.page);
  if (opts.limit) params.set("limit", opts.limit);
  const res = await api.get(
    `/api/conversations/${conversationId}/messages?${params}`
  );
  return res.data;
};

/**
 * Send a reply message in an existing thread.
 * @param {string} conversationId
 * @param {string} message
 * @returns {object} The new message
 */
export const sendMessage = async (conversationId, message) => {
  const res = await api.post(`/api/conversations/${conversationId}/messages`, {
    message,
  });
  return res.data.data;
};

/**
 * Mark all messages in a thread (sent by the other party) as read.
 * @param {string} conversationId
 */
export const markAsRead = async (conversationId) => {
  await api.patch(`/api/conversations/${conversationId}/read`);
};

/**
 * Get the total unread count across all conversations (derived client-side
 * from the conversations list to avoid an extra endpoint).
 * @param {Array} conversations — result of getConversations()
 * @returns {number}
 */
export const getTotalUnread = (conversations) =>
  conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
