import api, { responseData } from "./apiClient.js";

export async function listConversations() {
  return responseData(await api.get("/conversations"));
}

export async function getMessages(conversationId) {
  return responseData(
    await api.get(`/conversations/${conversationId}/messages`),
  );
}

export async function sendMessage(conversationId, message) {
  return responseData(
    await api.post(`/conversations/${conversationId}/messages`, { message }),
  );
}

export async function startConversation({ candidateId, jobId, message }) {
  return responseData(
    await api.post("/conversations", { candidateId, jobId, message }),
  );
}

export async function markConversationRead(conversationId) {
  return responseData(await api.patch(`/conversations/${conversationId}/read`));
}
