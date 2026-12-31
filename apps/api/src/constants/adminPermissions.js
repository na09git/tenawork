const ADMIN_ROLES = [
  "credentialing_reviewer",
  "support",
  "ai_governance",
  "super_admin",
];

// Explicit permission list. `overview:read` is granted to every admin role;
// `ai:publish` is granted to both `ai_governance` and `super_admin` (Phase 5 may optionally gate publishing with two-person approval).
const ROLE_PERMISSIONS = Object.freeze({
  credentialing_reviewer: Object.freeze([
    "overview:read",
    "testimonials:manage",
    "verifications:read",
    "verifications:review",
    "verifications:documents",
  ]),
  support: Object.freeze([
    "overview:read",
    "testimonials:manage",
    "users:read",
    "users:suspend",
    "impersonation:start",
  ]),
  ai_governance: Object.freeze([
    "overview:read",
    "testimonials:manage",
    "ai:read",
    "ai:simulate",
    "ai:publish",
  ]),
  super_admin: Object.freeze([
    "overview:read",
    "verifications:read",
    "verifications:review",
    "verifications:documents",
    "users:read",
    "users:suspend",
    "impersonation:start",
    "ai:read",
    "ai:simulate",
    "ai:publish",
    "taxonomy:manage",
    "roles:manage",
    "audit:read",
    "announcements:manage",
    "testimonials:manage",
  ]),
});

// Roles that will require MFA verification before launch
const MFA_REQUIRED_ROLES = Object.freeze(["super_admin", "support"]);

function getPermissionsForAdminRole(adminRole) {
  if (!adminRole || !ROLE_PERMISSIONS[adminRole]) return [];
  return [...ROLE_PERMISSIONS[adminRole]];
}

function hasAdminPermission(adminRole, permission) {
  if (!adminRole || !permission) return false;
  return Boolean(ROLE_PERMISSIONS[adminRole]?.includes(permission));
}

function hasAnyAdminPermission(adminRole, permissions = []) {
  return permissions.some((perm) => hasAdminPermission(adminRole, perm));
}

module.exports = {
  ADMIN_ROLES,
  ROLE_PERMISSIONS,
  MFA_REQUIRED_ROLES,
  getPermissionsForAdminRole,
  hasAdminPermission,
  hasAnyAdminPermission,
};
