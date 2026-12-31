export const ADMIN_PAGES = Object.freeze([
  { label: "Overview", path: "/admin/overview", routePath: "overview", permission: "overview:read" },
  { label: "Announcements", path: "/admin/announcements", routePath: "announcements", permission: "announcements:manage" },
  { label: "Testimonials", path: "/admin/testimonials", routePath: "testimonials", permission: "testimonials:manage" },
  { label: "Verification queue", path: "/admin/verifications", routePath: "verifications", permission: "verifications:read" },
  { label: "Users & orgs", path: "/admin/users", routePath: "users", permission: "users:read" },
  { label: "Taxonomy", path: "/admin/taxonomy", routePath: "taxonomy", permission: "taxonomy:manage" },
  { label: "AI Governance", path: "/admin/ai", routePath: "ai", permission: "ai:read" },
  { label: "Audit logs", path: "/admin/audit-logs", routePath: "audit-logs", permission: "audit:read" },
  { label: "Admin management", path: "/admin/admins", routePath: "admins", permission: "roles:manage" },
]);

export function getAccessibleAdminPages(hasPermission) {
  if (typeof hasPermission !== "function") return [];
  return ADMIN_PAGES.filter(({ permission }) => hasPermission(permission));
}
