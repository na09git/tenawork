import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser, registerUser } from "@/services/authService";
import { useAuthStore } from "@/store/useAuthStore";

const ROLE_REDIRECTS = {
  EMPLOYEE: "/pro/dashboard",
  EMPLOYER: "/employer/dashboard",
  ADMIN: "/admin/overview",
};

export function useAuth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const setAuth = useAuthStore((state) => state.setAuth);
  const navigate = useNavigate();

  const login = async (email, password) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await loginUser({ email, password });
      const { user, accessToken } = data;

      setAuth(user, accessToken);

      const destination = ROLE_REDIRECTS[user?.role] || "/";
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Invalid email or password.");
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (userData) => {
    console.log("[useAuth] register() called with:", userData);
    setIsLoading(true);
    setError(null);
    try {
      const data = await registerUser(userData);
      console.log("[useAuth] registerUser() succeeded:", data);
      const { user, accessToken } = data;

      setAuth(user, accessToken);

      const destination = ROLE_REDIRECTS[user?.role] || "/";
      navigate(destination, { replace: true });
    } catch (err) {
      console.error("[useAuth] registerUser() error:", err);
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
