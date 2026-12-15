import api, { responseData } from "./apiClient.js";

export async function getMyAdminPermissions() {
  return responseData(await api.get("/admin/me/permissions"));
}

export async function getAuditLogs(params = {}) {
  const response = await api.get("/admin/audit-logs", { params });
  return {
    logs: Array.isArray(response.data?.data) ? response.data.data : [],
    pagination: response.data?.pagination || {
      page: 1,
      limit: 25,
      total: 0,
      pages: 1,
    },
  };
}

export async function listAdminUsers() {
  return responseData(await api.get("/admin/admins"));
}

export async function updateAdminRole(userId, payload) {
  return responseData(await api.patch(`/admin/roles/${userId}`, payload));
}

export async function getAdminUsers(params = {}) {
  const response = await api.get("/admin/users", { params });
  return {
    users: Array.isArray(response.data?.data) ? response.data.data : [],
    pagination: response.data?.pagination || {
      page: 1,
      limit: 20,
      total: 0,
      pages: 1,
    },
  };
}

export async function getAdminUserDetail(userId) {
  return responseData(await api.get(`/admin/users/${userId}`));
}

export async function suspendAdminUser(userId, reason) {
  return responseData(
    await api.post(`/admin/users/${userId}/suspend`, { reason }),
  );
}

export async function reactivateAdminUser(userId, reason) {
  return responseData(
    await api.post(`/admin/users/${userId}/reactivate`, { reason }),
  );
}

export async function startSupportPreview(targetUserId, reason) {
  return responseData(
    await api.post("/admin/impersonation/start", { targetUserId, reason }),
  );
}

export async function getSupportPreview(sessionId, section = "overview") {
  return responseData(
    await api.get(`/admin/impersonation/${sessionId}/preview`, {
      params: { section },
    }),
  );
}

export async function endSupportPreview(sessionId, payload = {}) {
  return responseData(
    await api.post(`/admin/impersonation/${sessionId}/end`, payload),
  );
}

const adminService = {
  getMyAdminPermissions,
  getAuditLogs,
  listAdminUsers,
  updateAdminRole,
  getAdminUsers,
  getAdminUserDetail,
  suspendAdminUser,
  reactivateAdminUser,
  startSupportPreview,
  getSupportPreview,
  endSupportPreview,
};

export default adminService;
