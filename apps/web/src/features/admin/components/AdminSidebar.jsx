import { Link, NavLink } from "react-router-dom";
import { Cpu, LayoutDashboard, ScrollText, ShieldAlert, ShieldCheck, Tags, Users, UserCog } from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import { useAdminPermissions } from "@/features/admin/hooks/useAdminPermissions.js";
import { useAuthStore } from "@/store/useAuthStore.js";

export const ADMIN_ROLE_LABELS = {
  credentialing_reviewer: "Credentialing Reviewer",
  support: "Support",
  ai_governance: "AI Governance",
  super_admin: "Super Admin",
};

export const ADMIN_LINKS = [
  {
    label: "Overview",
    to: "/admin/overview",
    icon: LayoutDashboard,
    permission: "overview:read",
  },
  {
    label: "Verification queue",
    to: "/admin/verifications",
    icon: ShieldCheck,
    permission: "verifications:read",
  },
  {
    label: "Users & orgs",
    to: "/admin/users",
    icon: Users,
    permission: "users:read",
  },
  {
    label: "Taxonomy",
    to: "/admin/taxonomy",
    icon: Tags,
    permission: "taxonomy:manage",
  },
  {
    label: "AI Governance",
    to: "/admin/ai",
    icon: Cpu,
    permission: "ai:read",
  },
  {
    label: "Audit logs",
    to: "/admin/audit-logs",
    icon: ScrollText,
    permission: "audit:read",
  },
  { label: "Admin management", to: "/admin/admins", icon: UserCog, permission: "roles:manage" },
];

export function getVisibleAdminNavLinks(hasPermission) {
  if (typeof hasPermission !== "function") return [];
  return ADMIN_LINKS.filter((item) => !item.permission || hasPermission(item.permission));
}

const ITEM_CLASS =
  "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors";

const linkClass = ({ isActive }) =>
  `${ITEM_CLASS} ${
    isActive
      ? "bg-[#E8F0F7] font-bold text-[#142D4E]"
      : "font-medium text-slate-600 hover:bg-[#F5F8FC] hover:text-[#142D4E]"
  }`;

export default function AdminSidebar({ onNavigate }) {
  const user = useAuthStore((state) => state.user);
  const { adminRole, loaded, loading, hasPermission } = useAdminPermissions();

  if (user?.role !== "ADMIN") return null;

  const visibleLinks = getVisibleAdminNavLinks(hasPermission);
  const roleLabel = adminRole ? ADMIN_ROLE_LABELS[adminRole] || adminRole : null;

  return (
    <div className="px-[18px] py-[26px]">
      <Link
        to="/admin"
        aria-label="TenaWork Admin Console"
        onClick={onNavigate}
        className="flex items-center gap-2.5 px-1"
      >
        <TenaWorkLogo />
      </Link>

      <div className="mt-4 px-1">
        {roleLabel ? (
          <span className="inline-flex items-center rounded-full bg-[#DDF5F0] px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
            {roleLabel}
          </span>
        ) : loaded && !loading ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            No admin role assigned
          </span>
        ) : (
          <span className="inline-block h-5 w-28 animate-pulse rounded-full bg-[#E8F0F7]" />
        )}
      </div>

      <nav aria-label="Admin workspace" className="mt-8 space-y-1">
        {visibleLinks.map(({ label, to, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onNavigate} className={linkClass}>
            <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
            <span className="flex-1 truncate">{label}</span>
          </NavLink>
        ))}

        {loaded && !loading && visibleLinks.length === 0 && (
          <p className="rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] p-3 text-xs text-slate-600">
            No workspace sections are enabled for your account yet. Contact a Super Admin.
          </p>
        )}
      </nav>
    </div>
  );
}
