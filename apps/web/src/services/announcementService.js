import api, { responseData } from "./apiClient.js";

export async function listAnnouncements({ q = "", days = 0, sort = "newest" } = {}) {
  const params = { sort };
  if (q.trim()) params.q = q.trim();
  if (days) params.days = days;
  const response = await api.get("/announcement", { params });
  const data = responseData(response);
  return {
    items: Array.isArray(data) ? data : [],
    total: Number(response.headers["x-total-count"] ?? data?.length ?? 0),
  };
}

export async function createAnnouncement(payload) {
  return responseData(await api.post("/announcement", payload));
}

export async function updateAnnouncement(id, payload) {
  return responseData(await api.put(`/announcement/${id}`, payload));
}

export async function deleteAnnouncement(id) {
  await api.delete(`/announcement/${id}`);
}
