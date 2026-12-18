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

export async function listAdminUsers(params = {}) {
  return responseData(await api.get("/admin/admins", { params }));
}

export async function getAdminAccount(userId) {
  return responseData(await api.get(`/admin/admins/${userId}`));
}

export async function createAdminAccount(payload) {
  return responseData(await api.post("/admin/admins", payload));
}

export async function setAdminAccountStatus(userId, payload) {
  return responseData(await api.patch(`/admin/admins/${userId}/status`, payload));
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

export async function getTaxonomyTerms(params = {}) {
  return responseData(await api.get("/admin/taxonomy", { params }));
}

export async function getTaxonomyTermUsage(termId) {
  return responseData(await api.get(`/admin/taxonomy/${termId}/usage`));
}

export async function getTaxonomyTermVersions(termId) {
  return responseData(await api.get(`/admin/taxonomy/${termId}/versions`));
}

export async function createTaxonomyTerm(payload) {
  return responseData(await api.post("/admin/taxonomy", payload));
}

export async function updateTaxonomyTerm(termId, payload) {
  return responseData(await api.patch(`/admin/taxonomy/${termId}`, payload));
}

export async function deprecateTaxonomyTerm(termId, reason) {
  return responseData(
    await api.post(`/admin/taxonomy/${termId}/deprecate`, { reason }),
  );
}

export async function reactivateTaxonomyTerm(termId, reason) {
  return responseData(
    await api.post(`/admin/taxonomy/${termId}/reactivate`, { reason }),
  );
}

export async function mergeTaxonomyTerms(termId, payload) {
  return responseData(
    await api.post(`/admin/taxonomy/${termId}/merge`, payload),
  );
}

export async function getAiGovernanceConfigs() {
  return responseData(await api.get("/admin/ai/configs"));
}

export async function createAiDraft(payload) {
  return responseData(await api.post("/admin/ai/configs", payload));
}

export async function updateAiDraft(configId, payload) {
  return responseData(await api.patch(`/admin/ai/configs/${configId}`, payload));
}

export async function simulateAiConfig(configId, payload = {}) {
  return responseData(
    await api.post(`/admin/ai/configs/${configId}/simulate`, payload),
  );
}

export async function approveAiConfig(configId, payload = {}) {
  return responseData(
    await api.post(`/admin/ai/configs/${configId}/approve`, payload),
  );
}

export async function publishAiConfig(configId, payload) {
  return responseData(
    await api.post(`/admin/ai/configs/${configId}/publish`, payload),
  );
}

export async function rollbackAiConfig(configId, payload) {
  return responseData(
    await api.post(`/admin/ai/configs/${configId}/rollback`, payload),
  );
}

export async function getAiDebugOptions() {
  return responseData(await api.get("/admin/ai/debug-options"));
}

export async function debugAiMatch(payload) {
  return responseData(await api.post("/admin/ai/debug", payload));
}

export async function getAdminOverview({ refresh = false } = {}) {
  return responseData(
    await api.get("/admin/overview", {
      params: refresh ? { refresh: "1" } : undefined,
    }),
  );
}

const adminService = {
  getMyAdminPermissions,
  getAuditLogs,
  listAdminUsers,
  getAdminAccount,
  createAdminAccount,
  setAdminAccountStatus,
  updateAdminRole,
  getAdminUsers,
  getAdminUserDetail,
  suspendAdminUser,
  reactivateAdminUser,
  startSupportPreview,
  getSupportPreview,
  endSupportPreview,
  getTaxonomyTerms,
  getTaxonomyTermUsage,
  getTaxonomyTermVersions,
  createTaxonomyTerm,
  updateTaxonomyTerm,
  deprecateTaxonomyTerm,
  reactivateTaxonomyTerm,
  mergeTaxonomyTerms,
};

export default adminService;
