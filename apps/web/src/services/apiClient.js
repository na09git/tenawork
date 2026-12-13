import axios from "axios";
import { useAuthStore } from "../store/useAuthStore.js";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api/v1",
  headers: { "Content-Type": "application/json" },
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("tenawork.user") || "null");
  } catch {
    return null;
  }
}

// Attach accessToken to every request
api.interceptors.request.use((config) => {
  const token =
    localStorage.getItem("tenawork.accessToken") ||
    useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function isPublicPathname(pathname = "") {
  return (
    pathname === "/" ||
    pathname === "/jobs" ||
    pathname.startsWith("/jobs/") ||
    pathname === "/login" ||
    pathname === "/register"
  );
}

// Auto-refresh when accessToken expires (401)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/auth/login") &&
      !originalRequest.url?.includes("/auth/register") &&
      !originalRequest.url?.includes("/auth/refresh") &&
      !originalRequest.url?.includes("/auth/logout")
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((newToken) => {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken =
          localStorage.getItem("tenawork.refreshToken") ||
          useAuthStore.getState().refreshToken;
        if (!refreshToken) {
          throw new Error("No refresh token available");
        }

        // Normalize baseURL and call /api/v1/auth/refresh with refreshToken in JSON body
        const baseURL = (api.defaults.baseURL || "/api/v1").replace(
          /\/+$/,
          "",
        );
        const res = await axios.post(`${baseURL}/auth/refresh`, {
          refreshToken,
        });

        const payload = res.data?.data ?? res.data;
        const newAccessToken = payload?.accessToken;
        const newRefreshToken = payload?.refreshToken;

        if (!newAccessToken) {
          throw new Error("Refresh endpoint did not return a new accessToken");
        }

        localStorage.setItem("tenawork.accessToken", newAccessToken);
        if (newRefreshToken) {
          localStorage.setItem("tenawork.refreshToken", newRefreshToken);
        }

        const currentUser = useAuthStore.getState().user ?? getStoredUser();
        useAuthStore
          .getState()
          .setAuth(
            currentUser,
            newAccessToken,
            newRefreshToken || refreshToken,
          );

        api.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        processQueue(null, newAccessToken);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);

        delete api.defaults.headers.common.Authorization;
        useAuthStore.getState().logout();

        if (!isPublicPathname(window.location.pathname)) {
          window.location.href = "/login";
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export function responseData(response) {
  return response.data?.data ?? response.data;
}

export function getErrorMessage(error) {
  const resData = error.response?.data;
  const rawError = resData?.message || resData?.error;
  if (Array.isArray(rawError)) {
    return rawError.join(" ");
  }
  return rawError || error.message || "Request failed";
}

export default api;
