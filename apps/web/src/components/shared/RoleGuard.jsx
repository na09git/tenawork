import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";

const ROLE_HOME_ROUTES = {
  EMPLOYEE: "/pro/dashboard",
  EMPLOYER: "/employer/dashboard",
  ADMIN: "/admin/verifications",
};

export default function RoleGuard({ allowedRoles = [] }) {
  const { user, isAuthenticated } = useAuthStore();
  const location = useLocation();
  const authenticated =
    typeof isAuthenticated === "function" ? isAuthenticated() : isAuthenticated;

  if (!authenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    const fallbackRoute = ROLE_HOME_ROUTES[user?.role] || "/";
    return <Navigate to={fallbackRoute} replace />;
  }

  return <Outlet />;
}
