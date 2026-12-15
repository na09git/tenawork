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

const adminService = {
  getMyAdminPermissions,
  getAuditLogs,
  listAdminUsers,
  updateAdminRole,
};

export default adminService;
