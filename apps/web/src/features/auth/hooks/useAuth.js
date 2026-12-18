import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { loginUser, registerUser } from "@/services/authService";
import { getSafeInternalPath } from "@/utils/safeRedirect";

const ROLE_REDIRECTS = {
  EMPLOYEE: "/pro/dashboard",
  EMPLOYER: "/employer/dashboard",
  ADMIN: "/admin",
};

const ONBOARDING_REDIRECTS = {
  EMPLOYEE: "/pro/onboarding",
  EMPLOYER: "/employer/onboarding",
};

export function resolvePostAuthDestination(user, rawNext) {
  const roleDefault =
    user?.role === "ADMIN" && user?.admin_role === "super_admin"
      ? "/admin/verifications"
      : ROLE_REDIRECTS[user?.role] || "/";
  const safePath = getSafeInternalPath(rawNext, roleDefault);

  // If a non-employee logs in with a return path to a /pro page, send them to their normal default
  if (
    user?.role !== "EMPLOYEE" &&
    (safePath === "/pro" || safePath.startsWith("/pro/"))
  ) {
    return roleDefault;
  }

  return safePath;
}

export function resolvePostRegistrationDestination(user, rawNext) {
  const onboardingRoute = ONBOARDING_REDIRECTS[user?.role];
  if (!onboardingRoute) return resolvePostAuthDestination(user, rawNext);

  const safeNext = getSafeInternalPath(rawNext, "");
  if (
    safeNext &&
    (user?.role === "EMPLOYEE" ||
      (!safeNext.startsWith("/pro/") && safeNext !== "/pro"))
  ) {
    return `${onboardingRoute}?next=${encodeURIComponent(safeNext)}`;
  }

  return onboardingRoute;
}

export function useAuth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const rawNext =
    searchParams.get("next") ||
    (location.state?.from
      ? `${location.state.from.pathname || ""}${location.state.from.search || ""}`
      : "");

  const login = async (email, password) => {
    setIsLoading(true);
    setError(null);
    try {
      const { user } = await loginUser({ email, password });
      const destination = resolvePostAuthDestination(user, rawNext);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Invalid email or password.");
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (userData) => {
    setIsLoading(true);
    setError(null);
    try {
      const { user } = await registerUser(userData);
      const destination = resolvePostRegistrationDestination(user, rawNext);
      navigate(destination, { replace: true });
    } catch (err) {
      const resData = err.response?.data;
      const detailedMessage =
        resData?.message ||
        resData?.error ||
        (Array.isArray(resData?.errors)
          ? resData.errors[0]?.msg || resData.errors[0]?.message
          : null) ||
        "Registration failed. Please try again.";
      setError(detailedMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return { login, register, isLoading, error };
}
