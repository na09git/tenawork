import axios from "axios";
import { useAuthStore } from "../store/useAuthStore.js";

export const CSRF_HEADER_NAME = "X-Requested-With";
export const CSRF_HEADER_VALUE = "tenawork-web";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api/v1",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
  },
});

let isRefreshing = false;
let failedQueue = [];
let inFlightRefreshPromise = null;

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

export function getNormalizedBaseUrl() {
  return (api.defaults.baseURL || "/api/v1").replace(/\/+$/, "");
}

export async function refreshAccessToken() {
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  const baseURL = getNormalizedBaseUrl();
  inFlightRefreshPromise = axios
    .post(
      `${baseURL}/auth/refresh`,
      {},
      {
        withCredentials: true,
        headers: {
          "Content-Type": "application/json",
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      },
    )
    .then((res) => {
      const payload = res.data?.data ?? res.data;
      const newAccessToken = payload?.accessToken;
      const nextUser = payload?.user ?? useAuthStore.getState().user;

      if (!newAccessToken) {
        throw new Error("Refresh endpoint did not return a new accessToken");
      }

      useAuthStore.getState().setAuth(nextUser, newAccessToken);
      api.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;

      return { accessToken: newAccessToken, user: nextUser };
    })
    .finally(() => {
      inFlightRefreshPromise = null;
    });

  return inFlightRefreshPromise;
}

// Attach in-memory accessToken to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.withCredentials = true;
  if (!config.headers[CSRF_HEADER_NAME]) {
    config.headers[CSRF_HEADER_NAME] = CSRF_HEADER_VALUE;
  }
  return config;
});

export function isPublicPathname(pathname = "") {
  return (
    pathname === "/" ||
    pathname === "/jobs" ||
    pathname.startsWith("/jobs/") ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname.startsWith("/reset-password/") ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    pathname === "/help"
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
        const { accessToken: newAccessToken } = await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        processQueue(null, newAccessToken);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);

        delete api.defaults.headers.common.Authorization;
        useAuthStore.getState().logout();

        if (
          typeof window !== "undefined" &&
          !isPublicPathname(window.location.pathname)
        ) {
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
