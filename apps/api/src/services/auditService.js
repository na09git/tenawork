const crypto = require("crypto");
const AuditLog = require("../repositories/auditLog.repository");
const ApiError = require("../utils/apiError");
const extractToken = require("../utils/extractToken");

const REDACTED_KEYS = new Set([
  "password",
  "password_hash",
  "password_reset_token",
  "password_reset_token_expiry",
  "email_verification_code",
  "email_verification_expires",
  "token_hash",
  "refresh_token",
  "refreshtoken",
  "access_token",
  "accesstoken",
]);

const MASKED_ID_KEYS = new Set([
  "license_number",
  "licensenumber",
  "facility_license_number",
  "facilitylicensenumber",
  "professional_license",
  "tin_number",
  "tinnumber",
  "phone",
  "phone_number",
]);

function maskTail(value) {
  const str = String(value || "").trim();
  if (!str) return null;
  if (str.length <= 3) return "***";
  return `***${str.slice(-3)}`;
}

function maskEmail(value) {
  const str = String(value || "").trim();
  const at = str.indexOf("@");
  if (at <= 1) return "***";
  return `${str[0]}***${str.slice(at)}`;
}

/**
 * Recursively strips passwords/secrets and masks sensitive document IDs / PII
 * before persisting before_value / after_value snapshots in audit_logs.
 */
function sanitizeAuditSnapshot(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => sanitizeAuditSnapshot(item));
  if (typeof value !== "object") return value;

  const cleaned = {};
  for (const [key, rawVal] of Object.entries(value)) {
    const lower = key.toLowerCase();
    if (REDACTED_KEYS.has(lower)) {
      cleaned[key] = "[REDACTED]";
    } else if (MASKED_ID_KEYS.has(lower)) {
      cleaned[key] = rawVal ? maskTail(rawVal) : null;
    } else if (lower === "email" && rawVal) {
      cleaned[key] = maskEmail(rawVal);
    } else {
      cleaned[key] = sanitizeAuditSnapshot(rawVal);
    }
  }
  return cleaned;
}

function deriveSessionId(req) {
  if (!req) return null;
  const bearer = extractToken(req);
  if (bearer) {
    return crypto
      .createHash("sha256")
      .update(bearer)
      .digest("hex")
      .slice(0, 16);
  }
  if (req.cookies?.tenawork_refresh) {
    return crypto
      .createHash("sha256")
      .update(req.cookies.tenawork_refresh)
      .digest("hex")
      .slice(0, 16);
  }
  return null;
}

/**
 * Single mandatory backend audit helper.
 * When `isMutation` is true (default), a non-empty `reason` is required.
 */
async function recordAdminAudit({
  client = null,
  req = null,
  actor = null,
  action,
  targetType,
  targetId,
  beforeValue = null,
  afterValue = null,
  reason = null,
  isMutation = true,
}) {
  if (!action || !targetType || targetId === undefined || targetId === null) {
    throw new ApiError("Audit record requires action, targetType, and targetId", 500);
  }

  const trimmedReason = typeof reason === "string" ? reason.trim() : "";
  if (isMutation && !trimmedReason) {
    throw new ApiError("A reason is required for this admin action", 400);
  }

  const resolvedActor = actor || req?.adminActor || req?.user || {};
  const ipAddress =
    req?.ip ||
    req?.headers?.["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req?.socket?.remoteAddress ||
    null;

  return AuditLog.insertAuditLog(
    {
      actorId: resolvedActor.id || null,
      actorEmail: resolvedActor.email || null,
      actorRole: resolvedActor.role || "UNKNOWN",
      adminRole: resolvedActor.admin_role ?? req?.adminRole ?? null,
      action,
      targetType,
      targetId: String(targetId),
      beforeValue: sanitizeAuditSnapshot(beforeValue),
      afterValue: sanitizeAuditSnapshot(afterValue),
      reason: trimmedReason || null,
      ipAddress,
      sessionId: deriveSessionId(req),
    },
    client,
  );
}

/**
 * Lightweight best-effort audit logger for denied (403) admin access attempts.
 */
async function recordDeniedAccessAttempt({
  req,
  actor,
  requiredPermissions = [],
  detail = "Insufficient admin permissions",
}) {
  try {
    await recordAdminAudit({
      req,
      actor,
      action: "admin.access_denied",
      targetType: "admin_route",
      targetId: `${req?.method || "REQ"} ${req?.originalUrl || req?.path || ""}`.slice(
        0,
        120,
      ),
      beforeValue: { requiredPermissions },
      afterValue: {
        actorRole: actor?.role || null,
        adminRole: actor?.admin_role || null,
        detail,
      },
      reason: null,
      isMutation: false,
    });
  } catch {
    // Denied attempt logging must never mask the 403 response
  }
}

module.exports = {
  sanitizeAuditSnapshot,
  recordAdminAudit,
  recordDeniedAccessAttempt,
};
