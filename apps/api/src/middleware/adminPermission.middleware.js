const User = require("../repositories/user.repository");
const {
  getPermissionsForAdminRole,
  hasAnyAdminPermission,
} = require("../constants/adminPermissions");
const { recordDeniedAccessAttempt } = require("../services/auditService");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");

/**
 * Loads fresh admin role & permissions from PostgreSQL so downgraded or
 * deactivated admins take effect immediately without waiting for JWT expiry.
 * Also leaves a clean integration point for pre-launch MFA enforcement.
 */
const loadAdminContext = catchAsync(async (req, _res, next) => {
  if (!req.user?.id) {
    return next(new ApiError("Unauthorized: Authentication required", 401));
  }

  if (req.user.role !== "ADMIN") {
    await recordDeniedAccessAttempt({
      req,
      actor: req.user,
      detail: "Non-admin user attempted admin access",
    });
    return next(new ApiError("Forbidden: Admin access required", 403));
  }

  const dbUser = await User.findAdminAuthById(req.user.id);
  if (!dbUser || dbUser.role !== "ADMIN") {
    await recordDeniedAccessAttempt({
      req,
      actor: dbUser || req.user,
      detail: "Admin account missing or downgraded",
    });
    return next(new ApiError("Forbidden: Admin access revoked", 403));
  }

  req.adminActor = dbUser;
  req.adminRole = dbUser.admin_role || null;
  req.adminPermissions = getPermissionsForAdminRole(dbUser.admin_role);
  return next();
});

const requireAdminPermission = (...requiredPermissions) =>
  catchAsync(async (req, res, next) => {
    if (!req.user?.id) {
      return next(new ApiError("Unauthorized: Authentication required", 401));
    }

    if (req.user.role !== "ADMIN") {
      await recordDeniedAccessAttempt({
        req,
        actor: req.user,
        requiredPermissions,
        detail: `Role ${req.user.role} does not have admin access`,
      });
      return next(
        new ApiError(
          `Forbidden: ${req.user.role} role does not have access`,
          403,
        ),
      );
    }

    const dbUser = await User.findAdminAuthById(req.user.id);
    if (!dbUser || dbUser.role !== "ADMIN") {
      await recordDeniedAccessAttempt({
        req,
        actor: dbUser || req.user,
        requiredPermissions,
        detail: "Admin account missing or no longer ADMIN",
      });
      return next(new ApiError("Forbidden: Admin privileges required", 403));
    }

    // Fail closed if admin_role is NULL or unrecognized
    if (
      !dbUser.admin_role ||
      (requiredPermissions.length > 0 &&
        !hasAnyAdminPermission(dbUser.admin_role, requiredPermissions))
    ) {
      await recordDeniedAccessAttempt({
        req,
        actor: dbUser,
        requiredPermissions,
        detail: dbUser.admin_role
          ? `Admin role '${dbUser.admin_role}' lacks required permission`
          : "Admin account has no assigned admin_role",
      });
      return next(
        new ApiError(
          "Forbidden: You do not have permission for this admin action",
          403,
        ),
      );
    }

    // Pre-launch MFA enforcement hook point:
    // if (MFA_REQUIRED_ROLES.includes(dbUser.admin_role) && !req.user.mfaVerified) { ... }

    req.adminActor = dbUser;
    req.adminRole = dbUser.admin_role;
    req.adminPermissions = getPermissionsForAdminRole(dbUser.admin_role);
    return next();
  });

module.exports = {
  loadAdminContext,
  requireAdminPermission,
};
