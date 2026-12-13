import api, { responseData } from "./apiClient.js";

const CONVERSATIONS_ENDPOINT = "/conversations";

// 1. Employer: Start or reuse a conversation and send the first message
export async function startConversation(payload) {
  return responseData(await api.post(CONVERSATIONS_ENDPOINT, payload));
}

// 2. Authenticated User: List all conversations for the current user
export async function getConversations(params = {}) {
  return responseData(await api.get(CONVERSATIONS_ENDPOINT, { params }));
}

// 3. Authenticated User: Get messages within a conversation thread
export async function getMessages(conversationId, params = {}) {
  return responseData(
    await api.get(`${CONVERSATIONS_ENDPOINT}/${conversationId}/messages`, {
      params,
    }),
  );
}

// 4. Authenticated User: Send a message in a conversation thread
export async function sendMessage(conversationId, content) {
  const payload =
    typeof content === "string" ? { message: content } : content;
  return responseData(
    await api.post(
      `${CONVERSATIONS_ENDPOINT}/${conversationId}/messages`,
      payload,
    ),
  );
}

// 5. Authenticated User: Mark messages in a thread as read
export async function markAsRead(conversationId) {
  return responseData(
    await api.patch(`${CONVERSATIONS_ENDPOINT}/${conversationId}/read`),
  );
}

const conversationService = {
  startConversation,
  getConversations,
  getMessages,
  sendMessage,
  markAsRead,
};

export default conversationService;
