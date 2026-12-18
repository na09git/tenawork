import { Loader2 } from "lucide-react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";

const ROLE_HOME_ROUTES = {
  EMPLOYEE: "/pro/dashboard",
  EMPLOYER: "/employer/dashboard",
  ADMIN: "/admin",
};

export default function RoleGuard({ allowedRoles = [] }) {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const authInitialized = useAuthStore((s) => s.authInitialized);
  const location = useLocation();

  if (!authInitialized) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F5F8FC] text-[#142D4E]"
      >
        <Loader2 className="h-7 w-7 animate-spin text-[#18A999]" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-600">
          Restoring your session...
        </p>
      </div>
    );
  }

  const authenticated = Boolean(token && user);
  if (!authenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    const fallbackRoute =
      user?.role === "ADMIN" && user?.admin_role === "super_admin"
        ? "/admin/verifications"
        : ROLE_HOME_ROUTES[user?.role] || "/";
    return <Navigate to={fallbackRoute} replace />;
  }

  return <Outlet />;
}
