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
  return responseData(await api.get("/admin/verifications", { params }));
}

export async function reviewVerification(role, profileId, payload) {
  return responseData(
    await api.patch(`/admin/verifications/${role}/${profileId}`, payload),
  );
}

const verificationService = {
  resolveVerificationAssetUrl,
  sendVerificationOtp,
  verifyEmailOtp,
  getMyVerificationStatus,
  submitVerificationDocuments,
  getAdminVerifications,
  reviewVerification,
};

export default verificationService;
