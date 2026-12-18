const { pool } = require("../config/db");
const Transaction = require("../repositories/transaction.repository");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const { sendPasswordResetEmail } = require("../utils/sendPasswordResetEmail");
const { generateResetToken } = require("../utils/generateTokens");
const { ADMIN_ROLES } = require("../constants/adminPermissions");
const { REJECTION_REASON_CODES } = require("../constants/verificationWorkflow");
const AuditLog = require("../repositories/auditLog.repository");
const AdminOverview = require("../repositories/adminOverview.repository");
const AiConfig = require("../repositories/aiConfig.repository");
const Impersonation = require("../repositories/impersonation.repository");
const RefreshToken = require("../repositories/refreshToken.repository");
const Taxonomy = require("../repositories/taxonomy.repository");
const User = require("../repositories/user.repository");
const Verification = require("../repositories/verification.repository");
const {
  ALLOWED_MODELS,
  BASE_WEIGHT_KEYS,
  BONUS_WEIGHT_KEY,
  PROTECTED_ATTRIBUTE_KEYS,
  WEIGHT_DEFINITIONS,
  isSecondApproverRequired,
} = require("../constants/aiGovernance");
const {
  debugMatchPair,
  listDebugOptions,
  runDeterministicSimulation,
} = require("../services/aiGovernance.service");
const { recordAdminAudit } = require("../services/auditService");
const {
  notifyAccountSuspensionChange,
  notifyVerificationStatusChange,
} = require("../services/notification.service");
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

const getAdminOverview = catchAsync(async (req, res) => {
  const bypassCache = String(req.query?.refresh || "").trim() === "1";
  const overview = await AdminOverview.getAdminOverviewData(
    req.adminPermissions || [],
    { bypassCache },
  );

  res.status(200).json({
    success: true,
    data: overview,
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

const listAdmins = catchAsync(async (req, res) => {
  const { q = "", role = "", status = "" } = req.query || {};
  if (role && !ADMIN_ROLES.includes(String(role))) throw new ApiError("Invalid admin role filter", 400);
  if (status && !["active", "inactive"].includes(String(status))) throw new ApiError("Status must be active or inactive", 400);
  const admins = await User.searchAdminUsers({ q: String(q), role: String(role), status: String(status) });
  res.status(200).json({
    success: true,
    data: admins,
  });
});

const getAdmin = catchAsync(async (req, res, next) => {
  const admin = await User.findAdminById(req.params.userId);
  if (!admin) return next(new ApiError("Admin user not found", 404));
  const recentAuditEvents = await AuditLog.listForTarget({
    targetType: "admin_user",
    targetId: String(req.params.userId),
  });
  res.json({ success: true, data: { ...admin, recentAuditEvents } });
});

const createAdmin = catchAsync(async (req,res,next) => {
 const fullName=String(req.body?.full_name || '').trim();
 const email=String(req.body?.email || '').trim().toLowerCase();
 const adminRole=String(req.body?.adminRole || req.body?.role || '').trim();
 const reason=String(req.body?.reason || 'Administrator account created').trim();
 if(fullName.length<2 || fullName.length>120) return next(new ApiError('Full name must be between 2 and 120 characters',400));
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return next(new ApiError('A valid email is required',400));
 if(!ADMIN_ROLES.includes(adminRole)) return next(new ApiError(`adminRole must be one of: ${ADMIN_ROLES.join(', ')}`,400));
 if(await User.findByEmail(email)) return next(new ApiError('Email is already registered',409));
 const client=await pool.connect(); let created; let rawToken;
 try {
  await Transaction.begin(client);
  const hashedPassword=await bcrypt.hash(crypto.randomBytes(32).toString('hex'),12);
  created=await User.createAdminUser({email,full_name:fullName,hashedPassword,adminRole},client);
  rawToken=generateResetToken(created.id);
  const tokenHash=crypto.createHash('sha256').update(String(rawToken)).digest('hex');
  await User.setResetToken(created.id, tokenHash, new Date(Date.now()+15*60*1000), client);
  await recordAdminAudit({client,req,action:'admin.created',targetType:'admin_user',targetId:created.id,afterValue:{email,admin_role:adminRole},reason,isMutation:true});
  await Transaction.commit(client);
 } catch(e) { await Transaction.rollback(client); throw e; } finally {client.release();}
 let invitationSent=false;
 try { const result=await sendPasswordResetEmail(email,rawToken); invitationSent=Boolean(result?.delivered); } catch(e) { console.error('Administrator invitation delivery failed:', e.message); }
 res.status(201).json({success:true,data:created,invitationSent,message:invitationSent?'Administrator created and invitation sent':'Administrator created; invitation email is not configured or could not be delivered'});
});

const setAdminStatus = catchAsync(async (req, res, next) => {
  const { userId } = req.params;
  const active = req.body?.active;
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
  if (typeof active !== "boolean") return next(new ApiError("active must be true or false", 400));
  if (reason.length < 3 || reason.length > 500) return next(new ApiError("A reason between 3 and 500 characters is required", 400));
  if (String(userId) === String(req.user.id) && !active) return next(new ApiError("Administrators cannot deactivate their own account", 403));

  const client = await pool.connect();
  try {
    await Transaction.begin(client);
    const target = await User.findAdminById(userId, client);
    if (!target) { await Transaction.rollback(client); return next(new ApiError("Admin user not found", 404)); }
    if (!active && target.admin_role === "super_admin" && !target.is_suspended) {
      const count = await User.countActiveSuperAdmins({ excludeUserId: userId }, client);
      if (count < 1) { await Transaction.rollback(client); return next(new ApiError("At least one active super_admin account must remain", 400)); }
    }
    const updated = await User.setAdminStatus(userId, !active, client);
    if (!active) await RefreshToken.revokeAllForUser(userId, client);
    await recordAdminAudit({ client, req, actor: req.adminActor, action: active ? "admin.activated" : "admin.deactivated", targetType: "admin_user", targetId: userId, beforeValue: { is_suspended: target.is_suspended }, afterValue: { is_suspended: !active }, reason, isMutation: true });
    await Transaction.commit(client);
    res.json({ success: true, message: active ? "Admin activated" : "Admin deactivated", data: updated });
  } catch (err) {
    try { await Transaction.rollback(client); } catch {}
    throw err;
  } finally { client.release(); }
});

const updateAdminRole = catchAsync(async (req, res, next) => {
  const { userId } = req.params;
  const { adminRole, reason } = req.body || {};

  if (String(userId) === String(req.user.id)) {
    return next(
      new ApiError("Administrators cannot modify their own admin role", 403),
    );
  }

  const nextRole = typeof adminRole === "string" ? adminRole.trim() : "";
  if (!ADMIN_ROLES.includes(nextRole)) {
    return next(
      new ApiError(
        `adminRole must be one of: ${ADMIN_ROLES.join(", ")}`,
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
    await Transaction.begin(client);

    const admins = await User.lockAdminUsers(client);
    const target = admins.find((u) => String(u.id) === String(userId));
    if (!target) {
      await Transaction.rollback(client);
      return next(new ApiError("Admin user not found", 404));
    }

    const remainingSuperAdmins = admins.filter((u) => {
      const effectiveRole =
        String(u.id) === String(target.id) ? nextRole : u.admin_role;
      return effectiveRole === "super_admin" && !u.is_suspended;
    }).length;

    if (remainingSuperAdmins < 1) {
      await Transaction.rollback(client);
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

    await Transaction.commit(client);

    res.status(200).json({
      success: true,
      message: "Admin role updated",
      data: updated,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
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
    await Transaction.begin(client);

    const outcome = await Verification.claimVerification({
      role: normalizedRole,
      profileId,
      adminUser: req.adminActor,
      dbClient: client,
    });

    if (outcome?.notFound) {
      await Transaction.rollback(client);
      return next(new ApiError("Verification profile not found", 404));
    }
    if (outcome?.conflict) {
      await Transaction.rollback(client);
      return next(new ApiError(outcome.conflict, 409));
    }
    if (outcome?.invalidTransition) {
      await Transaction.rollback(client);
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

    await Transaction.commit(client);
    res.status(200).json({
      success: true,
      message: "Verification item claimed for review",
      data: outcome.updated,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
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
    await Transaction.begin(client);

    const outcome = await Verification.releaseVerification({
      role: normalizedRole,
      profileId,
      adminUser: req.adminActor,
      allowOverride: req.adminRole === "super_admin",
      dbClient: client,
    });

    if (outcome?.notFound) {
      await Transaction.rollback(client);
      return next(new ApiError("Verification profile not found", 404));
    }
    if (outcome?.conflict) {
      await Transaction.rollback(client);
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

    await Transaction.commit(client);
    res.status(200).json({
      success: true,
      message: "Verification lock released",
      data: outcome.updated,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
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
    await Transaction.begin(client);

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
      await Transaction.rollback(client);
      return next(new ApiError("Verification profile not found", 404));
    }
    if (outcome?.invalidInput) {
      await Transaction.rollback(client);
      return next(new ApiError(outcome.invalidInput, 400));
    }
    if (outcome?.invalidTransition || outcome?.conflict) {
      await Transaction.rollback(client);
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

    await Transaction.commit(client);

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
      await Transaction.rollback(client);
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

const listUsersDirectory = catchAsync(async (req, res) => {
  const {
    role = "ALL",
    status = "all",
    verificationStatus = "",
    subscriptionStatus = "",
    q = "",
    page = 1,
    limit = 20,
  } = req.query;

  const result = await User.listDirectoryUsers({
    role,
    status,
    verificationStatus,
    subscriptionStatus,
    q,
    page,
    limit,
  });

  res.status(200).json({
    success: true,
    data: result.users,
    pagination: result.pagination,
  });
});

const getUserDirectoryDetail = catchAsync(async (req, res, next) => {
  const { userId } = req.params;
  const detail = await User.findDirectoryAccountDetail(userId);
  if (!detail) {
    return next(new ApiError("User account not found", 404));
  }

  res.status(200).json({
    success: true,
    data: detail,
  });
});

const handleSuspensionTransition = (shouldSuspend) =>
  catchAsync(async (req, res, next) => {
    const { userId } = req.params;
    const rawReason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";

    if (String(userId) === String(req.user.id)) {
      return next(
        new ApiError("Administrators cannot suspend or reactivate their own account", 403),
      );
    }

    if (!rawReason) {
      return next(
        new ApiError(
          `A reason is required to ${shouldSuspend ? "suspend" : "reactivate"} a user account`,
          400,
        ),
      );
    }
    if (rawReason.length > 500) {
      return next(new ApiError("Reason must be 500 characters or fewer", 400));
    }

    const client = await pool.connect();
    try {
      await Transaction.begin(client);

      const target = await User.lockUserById(userId, client);
      if (!target) {
        await Transaction.rollback(client);
        return next(new ApiError("User account not found", 404));
      }

      if (target.role === "ADMIN") {
        await Transaction.rollback(client);
        return next(
          new ApiError("ADMIN accounts cannot be suspended from the user directory", 403),
        );
      }

      if (shouldSuspend && target.is_suspended) {
        await Transaction.rollback(client);
        return next(new ApiError("User account is already suspended", 409));
      }
      if (!shouldSuspend && !target.is_suspended) {
        await Transaction.rollback(client);
        return next(new ApiError("User account is already active", 409));
      }

      const updated = await User.setUserSuspensionState(
        userId,
        {
          isSuspended: shouldSuspend,
          reason: rawReason,
          adminUserId: req.adminActor.id,
        },
        client,
      );

      if (shouldSuspend) {
        await RefreshToken.revokeAllForUser(userId, client);
      }

      await recordAdminAudit({
        client,
        req,
        actor: req.adminActor,
        action: shouldSuspend ? "user.suspended" : "user.reactivated",
        targetType: "user",
        targetId: target.id,
        beforeValue: {
          is_suspended: target.is_suspended,
          suspended_at: target.suspended_at,
        },
        afterValue: {
          is_suspended: updated.is_suspended,
          suspended_at: updated.suspended_at,
        },
        reason: rawReason,
        isMutation: true,
      });

      await notifyAccountSuspensionChange({
        userId: target.id,
        isSuspended: shouldSuspend,
        dbClient: client,
      });

      await Transaction.commit(client);

      res.status(200).json({
        success: true,
        message: shouldSuspend
          ? "User account suspended"
          : "User account reactivated",
        data: updated,
      });
    } catch (err) {
      try {
        await Transaction.rollback(client);
      } catch {
        // Ignore rollback failure
      }
      throw err;
    } finally {
      client.release();
    }
  });

const suspendUser = handleSuspensionTransition(true);
const reactivateUser = handleSuspensionTransition(false);

const startSupportPreview = catchAsync(async (req, res, next) => {
  const { targetUserId, reason } = req.body || {};
  const trimmedReason = typeof reason === "string" ? reason.trim() : "";

  if (!targetUserId) {
    return next(new ApiError("targetUserId is required", 400));
  }
  if (trimmedReason.length < 5) {
    return next(
      new ApiError("A support reason of at least 5 characters is required to start Support Preview", 400),
    );
  }
  if (trimmedReason.length > 500) {
    return next(new ApiError("Reason must be 500 characters or fewer", 400));
  }

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    return next(new ApiError("Target user not found", 404));
  }
  if (targetUser.role === "ADMIN") {
    return next(new ApiError("Support Preview is not permitted for ADMIN accounts", 403));
  }

  const client = await pool.connect();
  try {
    await Transaction.begin(client);

    const session = await Impersonation.createSession(
      {
        adminUserId: req.adminActor.id,
        targetUserId: targetUser.id,
        targetRole: targetUser.role,
        reason: trimmedReason,
      },
      client,
    );

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "impersonation.started",
      targetType: "support_preview_session",
      targetId: session.id,
      beforeValue: null,
      afterValue: {
        sessionId: session.id,
        targetUserId: targetUser.id,
        targetRole: targetUser.role,
        mode: session.mode,
        expiresAt: session.expires_at,
      },
      reason: trimmedReason,
      isMutation: true,
    });

    await Transaction.commit(client);

    res.status(201).json({
      success: true,
      data: {
        sessionId: session.id,
        targetUserId: targetUser.id,
        targetRole: targetUser.role,
        targetName: targetUser.full_name || targetUser.email,
        targetEmail: targetUser.email,
        mode: session.mode,
        startedAt: session.started_at,
        expiresAt: session.expires_at,
      },
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const getSupportPreview = catchAsync(async (req, res, next) => {
  const { sessionId } = req.params;
  const section = String(req.query.section || "overview").trim().toLowerCase();

  if (!Impersonation.PREVIEW_SECTIONS.includes(section)) {
    return next(
      new ApiError(
        `Invalid preview section. Must be one of: ${Impersonation.PREVIEW_SECTIONS.join(", ")}`,
        400,
      ),
    );
  }

  const session = await Impersonation.findSessionById(sessionId);
  if (!session) {
    return next(new ApiError("Support Preview session not found", 404));
  }

  if (String(session.admin_user_id) !== String(req.adminActor.id)) {
    return next(
      new ApiError("Forbidden: This Support Preview session belongs to another administrator", 403),
    );
  }

  if (session.ended_at) {
    return next(new ApiError("Support Preview session has already ended", 410));
  }

  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await Impersonation.endSession(session.id, { endedReason: "expired" });
    return next(new ApiError("Support Preview session has expired", 410));
  }

  const preview = await Impersonation.buildCuratedSupportPreview({
    targetUserId: session.target_user_id,
    targetRole: session.target_role,
    section,
  });
  if (!preview) {
    return next(new ApiError("Target account no longer exists", 404));
  }

  await recordAdminAudit({
    req,
    actor: req.adminActor,
    action: "impersonation.page_viewed",
    targetType: "support_preview_session",
    targetId: session.id,
    beforeValue: null,
    afterValue: {
      section,
      targetUserId: session.target_user_id,
      targetRole: session.target_role,
    },
    reason: null,
    isMutation: false,
  });

  res.status(200).json({
    success: true,
    data: {
      sessionId: session.id,
      expiresAt: session.expires_at,
      mode: session.mode,
      ...preview,
    },
  });
});

const endSupportPreview = catchAsync(async (req, res, next) => {
  const { sessionId } = req.params;
  const reason =
    typeof req.body?.reason === "string" && req.body.reason.trim()
      ? req.body.reason.trim()
      : "Support preview session ended";
  const endedReason =
    req.body?.expired === true ? "expired" : "manual_exit";

  const session = await Impersonation.findSessionById(sessionId);
  if (!session) {
    return next(new ApiError("Support Preview session not found", 404));
  }

  if (
    String(session.admin_user_id) !== String(req.adminActor.id) &&
    req.adminRole !== "super_admin"
  ) {
    return next(new ApiError("Forbidden: You do not own this preview session", 403));
  }

  const client = await pool.connect();
  try {
    await Transaction.begin(client);
    const ended = await Impersonation.endSession(
      session.id,
      { endedReason },
      client,
    );

    if (!session.ended_at) {
      await recordAdminAudit({
        client,
        req,
        actor: req.adminActor,
        action: "impersonation.ended",
        targetType: "support_preview_session",
        targetId: session.id,
        beforeValue: { ended_at: null },
        afterValue: {
          ended_at: ended?.ended_at,
          ended_reason: ended?.ended_reason,
          targetUserId: session.target_user_id,
        },
        reason,
        isMutation: true,
      });
    }

    await Transaction.commit(client);

    res.status(200).json({
      success: true,
      message: "Support Preview ended",
      data: ended,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const requireTaxonomyReason = (rawReason) => {
  const trimmed = typeof rawReason === "string" ? rawReason.trim() : "";
  if (trimmed.length < 5) {
    throw new ApiError(
      "A reason of at least 5 characters is required for taxonomy changes",
      400,
    );
  }
  if (trimmed.length > 500) {
    throw new ApiError("Reason must be 500 characters or fewer", 400);
  }
  return trimmed;
};

const listTaxonomyTerms = catchAsync(async (req, res, next) => {
  const category = req.query.category
    ? String(req.query.category).trim().toLowerCase()
    : "all";
  const status = req.query.status
    ? String(req.query.status).trim().toLowerCase()
    : "all";
  const q = req.query.q ? String(req.query.q).trim() : "";

  if (
    category !== "all" &&
    !Taxonomy.TAXONOMY_CATEGORIES.includes(category)
  ) {
    return next(
      new ApiError(
        `category must be one of: ${Taxonomy.TAXONOMY_CATEGORIES.join(", ")}, or all`,
        400,
      ),
    );
  }
  if (status !== "all" && !Taxonomy.TAXONOMY_STATUSES.includes(status)) {
    return next(
      new ApiError(
        `status must be one of: ${Taxonomy.TAXONOMY_STATUSES.join(", ")}, or all`,
        400,
      ),
    );
  }

  const terms = await Taxonomy.listAdminTerms({ category, status, q });
  res.status(200).json({
    success: true,
    data: terms,
  });
});

const getTaxonomyUsage = catchAsync(async (req, res, next) => {
  const term = await Taxonomy.findTermById(req.params.termId);
  if (!term) {
    return next(new ApiError("Taxonomy term not found", 404));
  }

  const usage = await Taxonomy.computeUsageCountsForTerm(term);
  res.status(200).json({
    success: true,
    data: {
      termId: term.id,
      category: term.category,
      name: term.name,
      status: term.status,
      ...usage,
    },
  });
});

const getTaxonomyVersions = catchAsync(async (req, res, next) => {
  const term = await Taxonomy.findTermById(req.params.termId);
  if (!term) {
    return next(new ApiError("Taxonomy term not found", 404));
  }

  const versions = await Taxonomy.listTermVersions(req.params.termId);
  res.status(200).json({
    success: true,
    data: versions,
  });
});

const createTaxonomyTerm = catchAsync(async (req, res, next) => {
  const category = String(req.body?.category || "").trim().toLowerCase();
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const synonyms = req.body?.synonyms;
  const reason = requireTaxonomyReason(req.body?.reason);

  if (!Taxonomy.TAXONOMY_CATEGORIES.includes(category)) {
    return next(
      new ApiError(
        `category must be one of: ${Taxonomy.TAXONOMY_CATEGORIES.join(", ")}`,
        400,
      ),
    );
  }
  if (!name || name.length > 150) {
    return next(
      new ApiError("Term name is required and must be 150 characters or fewer", 400),
    );
  }

  const client = await pool.connect();
  try {
    await Transaction.begin(client);

    const created = await Taxonomy.createTerm(
      { category, name, synonyms, reason, adminUser: req.adminActor },
      client,
    );

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "taxonomy.created",
      targetType: "taxonomy_term",
      targetId: created.id,
      beforeValue: null,
      afterValue: Taxonomy.formatTermSnapshot(created),
      reason,
      isMutation: true,
    });

    await Transaction.commit(client);
    res.status(201).json({
      success: true,
      message: "Taxonomy term created",
      data: created,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    if (err.code === "23505") {
      return next(
        new ApiError("A term with this name or slug already exists in this category", 409),
      );
    }
    throw err;
  } finally {
    client.release();
  }
});

const updateTaxonomyTerm = catchAsync(async (req, res, next) => {
  const { termId } = req.params;
  const { name, synonyms } = req.body || {};
  const reason = requireTaxonomyReason(req.body?.reason);

  if (name === undefined && synonyms === undefined) {
    return next(new ApiError("Provide name or synonyms to update", 400));
  }
  if (name !== undefined && (!String(name).trim() || String(name).trim().length > 150)) {
    return next(
      new ApiError("Term name must be non-empty and 150 characters or fewer", 400),
    );
  }

  const client = await pool.connect();
  try {
    await Transaction.begin(client);

    const outcome = await Taxonomy.updateTerm(
      { termId, name, synonyms, reason, adminUser: req.adminActor },
      client,
    );
    if (outcome?.notFound) {
      await Transaction.rollback(client);
      return next(new ApiError("Taxonomy term not found", 404));
    }

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "taxonomy.updated",
      targetType: "taxonomy_term",
      targetId: termId,
      beforeValue: Taxonomy.formatTermSnapshot(outcome.previous),
      afterValue: {
        ...Taxonomy.formatTermSnapshot(outcome.updated),
        rewrites: outcome.rewrites,
      },
      reason,
      isMutation: true,
    });

    await Transaction.commit(client);
    res.status(200).json({
      success: true,
      message: "Taxonomy term updated",
      data: outcome.updated,
      rewrites: outcome.rewrites,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    if (err.code === "23505") {
      return next(
        new ApiError("A term with this name or slug already exists in this category", 409),
      );
    }
    throw err;
  } finally {
    client.release();
  }
});

const handleTaxonomyStatus = (targetStatus) =>
  catchAsync(async (req, res, next) => {
    const { termId } = req.params;
    const reason = requireTaxonomyReason(req.body?.reason);

    const client = await pool.connect();
    try {
      await Transaction.begin(client);

      const outcome = await Taxonomy.changeTermStatus(
        { termId, targetStatus, reason, adminUser: req.adminActor },
        client,
      );
      if (outcome?.notFound) {
        await Transaction.rollback(client);
        return next(new ApiError("Taxonomy term not found", 404));
      }

      await recordAdminAudit({
        client,
        req,
        actor: req.adminActor,
        action:
          targetStatus === "deprecated"
            ? "taxonomy.deprecated"
            : "taxonomy.reactivated",
        targetType: "taxonomy_term",
        targetId: termId,
        beforeValue: Taxonomy.formatTermSnapshot(outcome.previous),
        afterValue: Taxonomy.formatTermSnapshot(outcome.updated),
        reason,
        isMutation: true,
      });

      await Transaction.commit(client);
      res.status(200).json({
        success: true,
        message:
          targetStatus === "deprecated"
            ? "Taxonomy term deprecated"
            : "Taxonomy term reactivated",
        data: outcome.updated,
      });
    } catch (err) {
      try {
        await Transaction.rollback(client);
      } catch {
        // Ignore rollback failure
      }
      throw err;
    } finally {
      client.release();
    }
  });

const deprecateTaxonomyTerm = handleTaxonomyStatus("deprecated");
const reactivateTaxonomyTerm = handleTaxonomyStatus("active");

const mergeTaxonomyTerms = catchAsync(async (req, res, next) => {
  const { termId } = req.params;
  const { targetTermId } = req.body || {};
  const reason = requireTaxonomyReason(req.body?.reason);

  if (!targetTermId) {
    return next(new ApiError("targetTermId is required", 400));
  }

  const client = await pool.connect();
  try {
    await Transaction.begin(client);

    const outcome = await Taxonomy.mergeTerms(
      {
        sourceTermId: termId,
        targetTermId,
        reason,
        adminUser: req.adminActor,
      },
      client,
    );
    if (outcome?.notFound) {
      await Transaction.rollback(client);
      return next(new ApiError(outcome.notFound, 404));
    }

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "taxonomy.merged",
      targetType: "taxonomy_term",
      targetId: termId,
      beforeValue: Taxonomy.formatTermSnapshot(outcome.sourcePrevious),
      afterValue: {
        ...Taxonomy.formatTermSnapshot(outcome.sourceUpdated),
        targetId: outcome.targetUpdated.id,
        targetName: outcome.targetUpdated.name,
        targetSynonymsAfter: outcome.targetUpdated.synonyms,
        rewrites: outcome.rewrites,
      },
      reason,
      isMutation: true,
    });

    await Transaction.commit(client);
    res.status(200).json({
      success: true,
      message: "Taxonomy term merged",
      data: {
        source: outcome.sourceUpdated,
        target: outcome.targetUpdated,
        rewrites: outcome.rewrites,
      },
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const requireAiReason = (rawReason) => {
  const trimmed = typeof rawReason === "string" ? rawReason.trim() : "";
  if (trimmed.length < 5) {
    throw new ApiError(
      "A reason of at least 5 characters is required for AI governance actions",
      400,
    );
  }
  if (trimmed.length > 500) {
    throw new ApiError("Reason must be 500 characters or fewer", 400);
  }
  return trimmed;
};

const listAiConfigs = catchAsync(async (_req, res) => {
  const [publishedConfig, { configs, simulations }] = await Promise.all([
    AiConfig.getPublishedConfigWithFallback(),
    AiConfig.listConfigs(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      publishedConfig,
      configs,
      simulations,
      weightDefinitions: WEIGHT_DEFINITIONS,
      baseWeightKeys: BASE_WEIGHT_KEYS,
      bonusWeightKey: BONUS_WEIGHT_KEY,
      allowedModels: ALLOWED_MODELS,
      protectedAttributes: PROTECTED_ATTRIBUTE_KEYS,
      secondApproverRequired: isSecondApproverRequired(),
    },
  });
});

const createAiDraft = catchAsync(async (req, res) => {
  const { name, modelKey, weights } = req.body || {};
  const reason = requireAiReason(req.body?.reason);

  const client = await pool.connect();
  try {
    await Transaction.begin(client);

    const created = await AiConfig.createDraft(
      { name, modelKey, weights, reason, adminUser: req.adminActor },
      client,
    );

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "ai_config.created",
      targetType: "ai_engine_config",
      targetId: created.id,
      beforeValue: null,
      afterValue: AiConfig.formatConfigSnapshot(created),
      reason,
      isMutation: true,
    });

    await Transaction.commit(client);
    res.status(201).json({
      success: true,
      message: "AI scoring draft created",
      data: created,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const updateAiDraft = catchAsync(async (req, res, next) => {
  const { configId } = req.params;
  const { name, modelKey, weights } = req.body || {};
  const reason = requireAiReason(req.body?.reason);

  const client = await pool.connect();
  try {
    await Transaction.begin(client);

    const outcome = await AiConfig.updateDraft(
      { configId, name, modelKey, weights, reason },
      client,
    );
    if (outcome?.notFound) {
      await Transaction.rollback(client);
      return next(new ApiError("AI configuration not found", 404));
    }

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "ai_config.updated",
      targetType: "ai_engine_config",
      targetId: outcome.updated.id,
      beforeValue: AiConfig.formatConfigSnapshot(outcome.previous),
      afterValue: AiConfig.formatConfigSnapshot(outcome.updated),
      reason,
      isMutation: true,
    });

    await Transaction.commit(client);
    res.status(200).json({
      success: true,
      message: "AI configuration draft updated",
      data: outcome.updated,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const simulateAiConfig = catchAsync(async (req, res, next) => {
  const { configId } = req.params;
  const candidateConfig = await AiConfig.findConfigById(configId);
  if (!candidateConfig) {
    return next(new ApiError("AI configuration not found", 404));
  }
  if (!["draft", "simulated"].includes(candidateConfig.status)) {
    return next(
      new ApiError(
        `Only draft or simulated configurations can be simulated (current status: '${candidateConfig.status}')`,
        409,
      ),
    );
  }

  const baselineConfig = await AiConfig.getPublishedConfigWithFallback();
  const simulation = await runDeterministicSimulation({
    candidateConfig,
    baselineConfig,
  });

  const auditReason =
    typeof req.body?.reason === "string" && req.body.reason.trim().length >= 5
      ? req.body.reason.trim().slice(0, 500)
      : `Simulated v${candidateConfig.version_number} (${candidateConfig.model_key}) impact against ${simulation.sampleSize} pairs`;

  const client = await pool.connect();
  try {
    await Transaction.begin(client);

    const outcome = await AiConfig.recordSimulationResult(
      {
        configId: candidateConfig.id,
        expectedHash: candidateConfig.config_hash,
        sampleSize: simulation.sampleSize,
        metrics: simulation.metrics,
        resultsPreview: simulation.resultsPreview,
        adminUser: req.adminActor,
      },
      client,
    );
    if (outcome?.notFound) {
      await Transaction.rollback(client);
      return next(new ApiError("AI configuration not found", 404));
    }

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "ai_config.simulated",
      targetType: "ai_engine_config",
      targetId: outcome.updated.id,
      beforeValue: AiConfig.formatConfigSnapshot(outcome.previous),
      afterValue: {
        ...AiConfig.formatConfigSnapshot(outcome.updated),
        simulationMetrics: simulation.metrics,
      },
      reason: auditReason,
      isMutation: true,
    });

    await Transaction.commit(client);
    res.status(200).json({
      success: true,
      message: "Simulation completed",
      data: {
        config: outcome.updated,
        simulationRun: outcome.simulationRun,
      },
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const approveAiConfig = catchAsync(async (req, res, next) => {
  const { configId } = req.params;
  const auditReason =
    typeof req.body?.reason === "string" && req.body.reason.trim().length >= 5
      ? req.body.reason.trim().slice(0, 500)
      : "Second-approver sign-off after simulation";

  const client = await pool.connect();
  try {
    await Transaction.begin(client);

    const outcome = await AiConfig.approveConfig(
      { configId, adminUser: req.adminActor },
      client,
    );
    if (outcome?.notFound) {
      await Transaction.rollback(client);
      return next(new ApiError("AI configuration not found", 404));
    }

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "ai_config.approved",
      targetType: "ai_engine_config",
      targetId: outcome.updated.id,
      beforeValue: AiConfig.formatConfigSnapshot(outcome.previous),
      afterValue: AiConfig.formatConfigSnapshot(outcome.updated),
      reason: auditReason,
      isMutation: true,
    });

    await Transaction.commit(client);
    res.status(200).json({
      success: true,
      message: "AI configuration approved for publish",
      data: outcome.updated,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
});

const publishAiConfig = catchAsync(async (req, res, next) => {
  const { configId } = req.params;
  const reason = requireAiReason(req.body?.reason);

  const client = await pool.connect();
  try {
    await Transaction.begin(client);

    const outcome = await AiConfig.publishConfig(
      { configId, reason, adminUser: req.adminActor },
      client,
    );
    if (outcome?.notFound) {
      await Transaction.rollback(client);
      return next(new ApiError("AI configuration not found", 404));
    }

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "ai_config.published",
      targetType: "ai_engine_config",
      targetId: outcome.published.id,
      beforeValue: AiConfig.formatConfigSnapshot(outcome.previousPublished),
      afterValue: AiConfig.formatConfigSnapshot(outcome.published),
      reason,
      isMutation: true,
    });

    await Transaction.commit(client);
    AiConfig.invalidatePublishedConfigCache();

    res.status(200).json({
      success: true,
      message: `Published AI config v${outcome.published.version_number}`,
      data: outcome.published,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    if (err.code === "23505") {
      return next(
        new ApiError("Another configuration was published concurrently; retry publish", 409),
      );
    }
    throw err;
  } finally {
    client.release();
  }
});

const rollbackAiConfig = catchAsync(async (req, res, next) => {
  const { configId } = req.params;
  const reason = requireAiReason(req.body?.reason);

  const client = await pool.connect();
  try {
    await Transaction.begin(client);

    const outcome = await AiConfig.rollbackToConfig(
      { sourceConfigId: configId, reason, adminUser: req.adminActor },
      client,
    );
    if (outcome?.notFound) {
      await Transaction.rollback(client);
      return next(new ApiError("Source AI configuration not found", 404));
    }

    await recordAdminAudit({
      client,
      req,
      actor: req.adminActor,
      action: "ai_config.rolled_back",
      targetType: "ai_engine_config",
      targetId: outcome.published.id,
      beforeValue: AiConfig.formatConfigSnapshot(outcome.previousPublished),
      afterValue: {
        ...AiConfig.formatConfigSnapshot(outcome.published),
        rolledBackFromVersion: outcome.sourceConfig.version_number,
      },
      reason,
      isMutation: true,
    });

    await Transaction.commit(client);
    AiConfig.invalidatePublishedConfigCache();

    res.status(200).json({
      success: true,
      message: `Rolled back to v${outcome.sourceConfig.version_number} as new v${outcome.published.version_number}`,
      data: outcome.published,
    });
  } catch (err) {
    try {
      await Transaction.rollback(client);
    } catch {
      // Ignore rollback failure
    }
    if (err.code === "23505") {
      return next(
        new ApiError("Concurrent publish/rollback detected; please retry", 409),
      );
    }
    throw err;
  } finally {
    client.release();
  }
});

const getAiDebugOptions = catchAsync(async (_req, res) => {
  const options = await listDebugOptions();
  res.status(200).json({
    success: true,
    data: options,
  });
});

const debugAiMatch = catchAsync(async (req, res, next) => {
  const { employeeUserId, jobId, configId, weights, modelKey } = req.body || {};
  const activeConfig = await AiConfig.getPublishedConfigWithFallback();

  let selectedConfig = null;
  if (configId) {
    const found = await AiConfig.findConfigById(configId);
    if (!found) {
      return next(new ApiError("Selected AI configuration not found", 404));
    }
    selectedConfig = {
      id: found.id,
      version_number: Number(found.version_number),
      modelKey: modelKey || found.model_key,
      weights: weights || found.weights,
    };
  } else if (weights || modelKey) {
    selectedConfig = {
      id: null,
      version_number: null,
      modelKey: modelKey || activeConfig.model_key,
      weights: weights || activeConfig.weights,
    };
  }

  const result = await debugMatchPair({
    employeeUserId,
    jobId,
    configOverride: selectedConfig,
    activeConfig,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

module.exports = {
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
};
