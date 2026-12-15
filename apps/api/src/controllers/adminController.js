const { pool } = require("../config/db");
const { ADMIN_ROLES } = require("../constants/adminPermissions");
const { REJECTION_REASON_CODES } = require("../constants/verificationWorkflow");
const AuditLog = require("../repositories/auditLog.repository");
const User = require("../repositories/user.repository");
const Verification = require("../repositories/verification.repository");
const { recordAdminAudit } = require("../services/auditService");
const { notifyVerificationStatusChange } = require("../services/notification.service");
const { createSignedDocumentUrl } = require("../utils/signedDocumentUrl");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");

const getMyAdminPermissions = catchAsync(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      admin_role: req.adminRole || null,
      permissions: req.adminPermissions || [],
    },
  });
});

const listAuditLogs = catchAsync(async (req, res) => {
  const { actorId, action, targetType, targetId, q, from, to, page, limit } =
    req.query;
  const result = await AuditLog.listAuditLogs({
    actorId,
    action,
    targetType,
    targetId,
    q,
    from,
    to,
    page,
    limit,
  });

  res.status(200).json({
    success: true,
    data: result.logs,
    pagination: result.pagination,
  });
});

const listAdmins = catchAsync(async (_req, res) => {
  const admins = await User.listAdminUsers();
  res.status(200).json({
    success: true,
    data: admins,
  });
});

const updateAdminRole = catchAsync(async (req, res, next) => {
  const { userId } = req.params;
  const { adminRole, reason } = req.body || {};

  if (String(userId) === String(req.user.id)) {
    return next(
      new ApiError("Administrators cannot modify their own admin role", 403),
    );
  }

  const nextRole =
    adminRole === null || adminRole === ""
      ? null
      : String(adminRole).trim();
  if (nextRole !== null && !ADMIN_ROLES.includes(nextRole)) {
    return next(
      new ApiError(
        `adminRole must be one of: ${ADMIN_ROLES.join(", ")}, or null`,
        400,
      ),
    );
  }

  const trimmedReason = typeof reason === "string" ? reason.trim() : "";
  if (!trimmedReason) {
    return next(
      new ApiError("A reason is required to change an admin role", 400),
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const admins = await User.lockAdminUsers(client);
    const target = admins.find((u) => String(u.id) === String(userId));
    if (!target) {
      await client.query("ROLLBACK");
      return next(new ApiError("Admin user not found", 404));
    }

    const remainingSuperAdmins = admins.filter((u) => {
      const effectiveRole =
        String(u.id) === String(target.id) ? nextRole : u.admin_role;
      return effectiveRole === "super_admin";
    }).length;

    if (remainingSuperAdmins < 1) {
      await client.query("ROLLBACK");
      return next(
        new ApiError(
          "Cannot change role: at least one super_admin account must remain active",
          400,
        ),
      );
    }

    const updated = await User.updateAdminRole(userId, nextRole, client);
    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "admin.role.updated",
      targetType: "admin_user",
      targetId: target.id,
      beforeValue: { admin_role: target.admin_role },
      afterValue: { admin_role: updated?.admin_role ?? nextRole },
      reason: trimmedReason,
      isMutation: true,
    });

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Admin role updated",
      data: updated,
    });
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const listVerifications = catchAsync(async (req, res) => {
  if (typeof Verification.expireOverdueCredentials === "function") {
    await Verification.expireOverdueCredentials({
      actorAdmin: req.adminActor,
      req,
    });
  }

  const {
    status = "open",
    role = "ALL",
    licenseType = "",
    region = "",
    age = "",
    q = "",
  } = req.query;

  const items = await Verification.listForAdmin({
    status,
    role,
    licenseType,
    region,
    age,
    q,
  });

  res.status(200).json({
    success: true,
    data: items,
    reasonCodes: Object.values(REJECTION_REASON_CODES),
  });
});

const claimVerification = catchAsync(async (req, res, next) => {
  const normalizedRole = String(req.params.role || "").toUpperCase();
  const { profileId } = req.params;

  if (!["EMPLOYEE", "EMPLOYER"].includes(normalizedRole)) {
    return next(
      new ApiError("role parameter must be EMPLOYEE or EMPLOYER", 400),
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const outcome = await Verification.claimVerification({
      role: normalizedRole,
      profileId,
      adminUser: req.adminActor,
      dbClient: client,
    });

    if (outcome?.notFound) {
      await client.query("ROLLBACK");
      return next(new ApiError("Verification profile not found", 404));
    }
    if (outcome?.conflict) {
      await client.query("ROLLBACK");
      return next(new ApiError(outcome.conflict, 409));
    }
    if (outcome?.invalidTransition) {
      await client.query("ROLLBACK");
      return next(new ApiError(outcome.invalidTransition, 409));
    }

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "verification.claimed",
      targetType: `${normalizedRole.toLowerCase()}_profile`,
      targetId: profileId,
      beforeValue: outcome.previous,
      afterValue: outcome.updated,
      reason: "Claimed credential item for compliance review",
      isMutation: true,
    });

    if (outcome.transitionedFromSubmitted && outcome.updated?.user_id) {
      await notifyVerificationStatusChange({
        userId: outcome.updated.user_id,
        role: normalizedRole,
        status: "in_review",
        dbClient: client,
      });
    }

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "Verification item claimed for review",
      data: outcome.updated,
    });
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const releaseVerification = catchAsync(async (req, res, next) => {
  const normalizedRole = String(req.params.role || "").toUpperCase();
  const { profileId } = req.params;
  const reason =
    typeof req.body?.reason === "string" && req.body.reason.trim()
      ? req.body.reason.trim()
      : "Released verification reviewer lock";

  if (!["EMPLOYEE", "EMPLOYER"].includes(normalizedRole)) {
    return next(
      new ApiError("role parameter must be EMPLOYEE or EMPLOYER", 400),
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const outcome = await Verification.releaseVerification({
      role: normalizedRole,
      profileId,
      adminUser: req.adminActor,
      allowOverride: req.adminRole === "super_admin",
      dbClient: client,
    });

    if (outcome?.notFound) {
      await client.query("ROLLBACK");
      return next(new ApiError("Verification profile not found", 404));
    }
    if (outcome?.conflict) {
      await client.query("ROLLBACK");
      return next(new ApiError(outcome.conflict, 409));
    }

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "verification.released",
      targetType: `${normalizedRole.toLowerCase()}_profile`,
      targetId: profileId,
      beforeValue: outcome.previous,
      afterValue: outcome.updated,
      reason,
      isMutation: true,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "Verification lock released",
      data: outcome.updated,
    });
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const getVerificationDocumentSignedUrl = catchAsync(async (req, res, next) => {
  const normalizedRole = String(req.params.role || "").toUpperCase();
  const { profileId } = req.params;
  const docType = String(req.params.docType || "").toLowerCase();

  if (!["EMPLOYEE", "EMPLOYER"].includes(normalizedRole)) {
    return next(
      new ApiError("role parameter must be EMPLOYEE or EMPLOYER", 400),
    );
  }
  if (!["license", "degree"].includes(docType)) {
    return next(new ApiError("docType must be 'license' or 'degree'", 400));
  }
  if (normalizedRole === "EMPLOYER" && docType === "degree") {
    return next(new ApiError("Employers do not have degree documents", 404));
  }

  const profile = await Verification.findProfileByRoleAndId(
    normalizedRole,
    profileId,
  );
  if (!profile) {
    return next(new ApiError("Verification profile not found", 404));
  }

  const storedUrl =
    docType === "degree"
      ? profile.degree_document_url
      : profile.license_document_url;
  if (!storedUrl) {
    return next(new ApiError("Requested document has not been uploaded", 404));
  }

  const signed = createSignedDocumentUrl({
    role: normalizedRole,
    profileId,
    docType,
    storedUrl,
  });
  if (!signed) {
    return next(new ApiError("Stored document reference is invalid", 404));
  }

  await recordAdminAudit({
    req,
    actor: req.adminActor,
    action: "verification.document_viewed",
    targetType: `${normalizedRole.toLowerCase()}_profile`,
    targetId: profileId,
    beforeValue: null,
    afterValue: {
      docType,
      expiresAt: signed.expiresAt,
    },
    reason: null,
    isMutation: false,
  });

  res.status(200).json({
    success: true,
    data: {
      url: signed.url,
      expiresAt: signed.expiresAt,
      ttlSeconds: signed.ttlSeconds,
      filename: signed.filename,
      contentType: signed.contentType,
    },
  });
});

const reviewVerification = catchAsync(async (req, res, next) => {
  const normalizedRole = String(req.params.role || "").toUpperCase();
  const { profileId } = req.params;
  const { action, reasonCode, notes, reason } = req.body || {};

  if (!["EMPLOYEE", "EMPLOYER"].includes(normalizedRole)) {
    return next(
      new ApiError("role parameter must be EMPLOYEE or EMPLOYER", 400),
    );
  }

  const normalizedAction = String(action || "").toLowerCase();
  if (!["approve", "reject", "request_more_info"].includes(normalizedAction)) {
    return next(
      new ApiError(
        "action must be 'approve', 'reject', or 'request_more_info'",
        400,
      ),
    );
  }

  const trimmedNotes =
    typeof notes === "string"
      ? notes.trim()
      : typeof reason === "string"
        ? reason.trim()
        : "";
  const normalizedReasonCode =
    typeof reasonCode === "string" && reasonCode.trim()
      ? reasonCode.trim().toUpperCase()
      : null;

  if (
    ["reject", "request_more_info"].includes(normalizedAction) &&
    !trimmedNotes &&
    !normalizedReasonCode
  ) {
    return next(
      new ApiError(
        "Please select a reason code or provide explanation notes",
        400,
      ),
    );
  }
  if (
    normalizedReasonCode &&
    !REJECTION_REASON_CODES[normalizedReasonCode]
  ) {
    return next(new ApiError("Invalid verification reasonCode", 400));
  }
  if (trimmedNotes.length > 1000) {
    return next(
      new ApiError("Verification notes must be 1000 characters or fewer", 400),
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const outcome = await Verification.reviewProfileVerification({
      role: normalizedRole,
      profileId,
      action: normalizedAction,
      reasonCode: normalizedReasonCode,
      notes: trimmedNotes,
      adminUser: req.adminActor,
      allowOverride: req.adminRole === "super_admin",
      dbClient: client,
    });

    if (outcome?.notFound) {
      await client.query("ROLLBACK");
      return next(new ApiError("Verification profile not found", 404));
    }
    if (outcome?.invalidInput) {
      await client.query("ROLLBACK");
      return next(new ApiError(outcome.invalidInput, 400));
    }
    if (outcome?.invalidTransition || outcome?.conflict) {
      await client.query("ROLLBACK");
      return next(
        new ApiError(outcome.invalidTransition || outcome.conflict, 409),
      );
    }

    const auditReason =
      normalizedAction === "approve"
        ? trimmedNotes || "No reason provided (legacy flow)"
        : outcome.feedbackMessage || trimmedNotes || normalizedReasonCode;

    const actionVerb =
      normalizedAction === "approve"
        ? "verification.approved"
        : normalizedAction === "request_more_info"
          ? "verification.needs_more_info"
          : "verification.rejected";

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: actionVerb,
      targetType: `${normalizedRole.toLowerCase()}_profile`,
      targetId: profileId,
      beforeValue: outcome.previous,
      afterValue: outcome.updated,
      reason: auditReason,
      isMutation: true,
    });

    if (outcome.updated?.user_id) {
      await notifyVerificationStatusChange({
        userId: outcome.updated.user_id,
        role: normalizedRole,
        status: outcome.nextStatus,
        reasonCode: outcome.reasonCode,
        message: outcome.feedbackMessage,
        dbClient: client,
      });
    }

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message:
        normalizedAction === "approve"
          ? "Verification approved"
          : normalizedAction === "request_more_info"
            ? "Additional verification information requested"
            : "Verification rejected",
      data: outcome.updated,
    });
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const runExpirySweep = catchAsync(async (req, res) => {
  const result = await Verification.expireOverdueCredentials({
    actorAdmin: req.adminActor,
    req,
  });

  res.status(200).json({
    success: true,
    message: "Credential expiry check complete",
    data: result,
  });
});

module.exports = {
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
};
