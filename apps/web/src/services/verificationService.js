import api, { responseData } from "./apiClient.js";

export function resolveVerificationAssetUrl(assetPath) {
  if (!assetPath) return null;
  if (/^https?:\/\//i.test(assetPath)) return assetPath;

  const base = api.defaults.baseURL || "/api/v1";
  if (/^https?:\/\//i.test(base)) {
    try {
      const origin = new URL(base).origin;
      return `${origin}${assetPath.startsWith("/") ? assetPath : `/${assetPath}`}`;
    } catch {
      return assetPath;
    }
  }
  return assetPath.startsWith("/") ? assetPath : `/${assetPath}`;
}

export async function sendVerificationOtp() {
  return responseData(await api.post("/auth/send-verification-otp"));
}

export async function verifyEmailOtp(code) {
  return responseData(await api.post("/auth/verify-email", { code }));
}

export async function getMyVerificationStatus() {
  return responseData(await api.get("/verifications/me"));
}

export async function submitVerificationDocuments(formData) {
  return responseData(
    await api.post("/verifications/submit", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  );
}

export async function getAdminVerifications(params = {}) {
  return await api.get("/admin/verifications", { params }).then((res) => ({
    items: Array.isArray(res.data?.data) ? res.data.data : [],
    reasonCodes: Array.isArray(res.data?.reasonCodes) ? res.data.reasonCodes : [],
  }));
}

export async function claimVerification(role, profileId) {
  return responseData(
    await api.post(`/admin/verifications/${role}/${profileId}/claim`),
  );
}

export async function releaseVerification(role, profileId, reason) {
  return responseData(
    await api.post(`/admin/verifications/${role}/${profileId}/release`, {
      reason,
    }),
  );
}

export async function getSignedVerificationDocumentUrl(
  role,
  profileId,
  docType,
) {
  return responseData(
    await api.get(
      `/admin/verifications/${role}/${profileId}/documents/${docType}/signed-url`,
    ),
  );
}

export async function reviewVerification(role, profileId, payload) {
  return responseData(
    await api.patch(`/admin/verifications/${role}/${profileId}`, payload),
  );
}

export async function expireOverdueVerifications() {
  return responseData(await api.post("/admin/verifications/expire-overdue"));
}

export async function getMyNotifications(params = {}) {
  return await api.get("/notifications", { params }).then((res) => ({
    notifications: Array.isArray(res.data?.data) ? res.data.data : [],
    unreadCount: res.data?.unreadCount ?? 0,
  }));
}

export async function markNotificationRead(id) {
  return responseData(await api.patch(`/notifications/${id}/read`));
}

export async function markAllNotificationsRead() {
  return responseData(await api.patch("/notifications/read-all"));
}

const verificationService = {
  resolveVerificationAssetUrl,
  sendVerificationOtp,
  verifyEmailOtp,
  getMyVerificationStatus,
  submitVerificationDocuments,
  getAdminVerifications,
  claimVerification,
  releaseVerification,
  getSignedVerificationDocumentUrl,
  reviewVerification,
  expireOverdueVerifications,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};

export default verificationService;
