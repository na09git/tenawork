const express = require("express");
const {
  getMyAdminPermissions,
  listAuditLogs,
  listAdmins,
  updateAdminRole,
  listVerifications,
  claimVerification,
  releaseVerification,
  getVerificationDocumentSignedUrl,
  reviewVerification,
  runExpirySweep,
  listUsersDirectory,
  getUserDirectoryDetail,
  suspendUser,
  reactivateUser,
  startSupportPreview,
  getSupportPreview,
  endSupportPreview,
} = require("../controllers/adminController");
const {
  loadAdminContext,
  requireAdminPermission,
} = require("../middleware/adminPermission.middleware");
const { requireAuth } = require("../middleware/auth.middleware");
const { adminSensitiveLimiter } = require("../middleware/rateLimit.middleware");

const router = express.Router();

router.use(requireAuth);

router.get("/me/permissions", loadAdminContext, getMyAdminPermissions);

router.get(
  "/audit-logs",
  requireAdminPermission("audit:read"),
  listAuditLogs,
);

router.get(
  "/admins",
  requireAdminPermission("roles:manage"),
  listAdmins,
);

router.patch(
  "/roles/:userId",
  adminSensitiveLimiter,
  requireAdminPermission("roles:manage"),
  updateAdminRole,
);

router.get(
  "/verifications",
  requireAdminPermission("verifications:read"),
  listVerifications,
);

router.post(
  "/verifications/expire-overdue",
  adminSensitiveLimiter,
  requireAdminPermission("verifications:review"),
  runExpirySweep,
);

router.get(
  "/verifications/:role/:profileId/documents/:docType/signed-url",
  requireAdminPermission("verifications:documents"),
  getVerificationDocumentSignedUrl,
);

router.post(
  "/verifications/:role/:profileId/claim",
  adminSensitiveLimiter,
  requireAdminPermission("verifications:review"),
  claimVerification,
);

router.post(
  "/verifications/:role/:profileId/release",
  adminSensitiveLimiter,
  requireAdminPermission("verifications:review"),
  releaseVerification,
);

router.patch(
  "/verifications/:role/:profileId",
  adminSensitiveLimiter,
  requireAdminPermission("verifications:review"),
  reviewVerification,
);

router.get(
  "/users",
  requireAdminPermission("users:read"),
  listUsersDirectory,
);

router.get(
  "/users/:userId",
  requireAdminPermission("users:read"),
  getUserDirectoryDetail,
);

router.post(
  "/users/:userId/suspend",
  adminSensitiveLimiter,
  requireAdminPermission("users:suspend"),
  suspendUser,
);

router.post(
  "/users/:userId/reactivate",
  adminSensitiveLimiter,
  requireAdminPermission("users:suspend"),
  reactivateUser,
);

router.post(
  "/impersonation/start",
  adminSensitiveLimiter,
  requireAdminPermission("impersonation:start"),
  startSupportPreview,
);

router.get(
  "/impersonation/:sessionId/preview",
  requireAdminPermission("impersonation:start"),
  getSupportPreview,
);

router.post(
  "/impersonation/:sessionId/end",
  adminSensitiveLimiter,
  requireAdminPermission("impersonation:start"),
  endSupportPreview,
);

module.exports = router;
