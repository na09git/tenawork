const express = require("express");
const {
  getMyAdminPermissions,
  getAdminOverview,
  listAuditLogs,
  listAdmins,
  getAdmin,
  createAdmin,
  setAdminStatus,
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
  listTaxonomyTerms,
  getTaxonomyUsage,
  getTaxonomyVersions,
  createTaxonomyTerm,
  updateTaxonomyTerm,
  deprecateTaxonomyTerm,
  reactivateTaxonomyTerm,
  mergeTaxonomyTerms,
  listAiConfigs,
  createAiDraft,
  updateAiDraft,
  simulateAiConfig,
  approveAiConfig,
  publishAiConfig,
  rollbackAiConfig,
  getAiDebugOptions,
  debugAiMatch,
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
  "/overview",
  requireAdminPermission("overview:read"),
  getAdminOverview,
);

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

router.post("/admins", adminSensitiveLimiter, requireAdminPermission("roles:manage"), createAdmin);
router.get("/admins/:userId", requireAdminPermission("roles:manage"), getAdmin);
router.patch("/admins/:userId/status", adminSensitiveLimiter, requireAdminPermission("roles:manage"), setAdminStatus);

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

router.get(
  "/taxonomy",
  requireAdminPermission("taxonomy:manage"),
  listTaxonomyTerms,
);

router.get(
  "/taxonomy/:termId/usage",
  requireAdminPermission("taxonomy:manage"),
  getTaxonomyUsage,
);

router.get(
  "/taxonomy/:termId/versions",
  requireAdminPermission("taxonomy:manage"),
  getTaxonomyVersions,
);

router.post(
  "/taxonomy",
  adminSensitiveLimiter,
  requireAdminPermission("taxonomy:manage"),
  createTaxonomyTerm,
);

router.patch(
  "/taxonomy/:termId",
  adminSensitiveLimiter,
  requireAdminPermission("taxonomy:manage"),
  updateTaxonomyTerm,
);

router.post(
  "/taxonomy/:termId/deprecate",
  adminSensitiveLimiter,
  requireAdminPermission("taxonomy:manage"),
  deprecateTaxonomyTerm,
);

router.post(
  "/taxonomy/:termId/reactivate",
  adminSensitiveLimiter,
  requireAdminPermission("taxonomy:manage"),
  reactivateTaxonomyTerm,
);

router.post(
  "/taxonomy/:termId/merge",
  adminSensitiveLimiter,
  requireAdminPermission("taxonomy:manage"),
  mergeTaxonomyTerms,
);

router.get(
  "/ai/configs",
  requireAdminPermission("ai:read"),
  listAiConfigs,
);

router.get(
  "/ai/debug-options",
  requireAdminPermission("ai:read"),
  getAiDebugOptions,
);

router.post(
  "/ai/debug",
  requireAdminPermission("ai:read"),
  debugAiMatch,
);

router.post(
  "/ai/configs",
  adminSensitiveLimiter,
  requireAdminPermission("ai:simulate"),
  createAiDraft,
);

router.patch(
  "/ai/configs/:configId",
  adminSensitiveLimiter,
  requireAdminPermission("ai:simulate"),
  updateAiDraft,
);

router.post(
  "/ai/configs/:configId/simulate",
  adminSensitiveLimiter,
  requireAdminPermission("ai:simulate"),
  simulateAiConfig,
);

router.post(
  "/ai/configs/:configId/approve",
  adminSensitiveLimiter,
  requireAdminPermission("ai:publish"),
  approveAiConfig,
);

router.post(
  "/ai/configs/:configId/publish",
  adminSensitiveLimiter,
  requireAdminPermission("ai:publish"),
  publishAiConfig,
);

router.post(
  "/ai/configs/:configId/rollback",
  adminSensitiveLimiter,
  requireAdminPermission("ai:publish"),
  rollbackAiConfig,
);

module.exports = router;
