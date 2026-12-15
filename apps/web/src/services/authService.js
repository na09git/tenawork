import api, { responseData } from "./apiClient.js";
import { useAuthStore } from "../store/useAuthStore.js";

function saveSession(payload) {
  const data = payload?.data || payload;

  if (data?.accessToken) {
    localStorage.setItem("tenawork.accessToken", data.accessToken);
  }

  if (data?.refreshToken) {
    localStorage.setItem("tenawork.refreshToken", data.refreshToken);
  }

  if (data?.user) {
    localStorage.setItem("tenawork.user", JSON.stringify(data.user));
  }

  if (data?.user && data?.accessToken) {
    localStorage.setItem("tenawork.hasSignedIn", "true");
    useAuthStore
      .getState()
      .setAuth(data.user, data.accessToken, data.refreshToken);
  }

  return data;
}

export async function loginUser(credentials) {
  const res = await api.post("/auth/login", credentials);
  return saveSession(responseData(res));
}

export async function registerUser(userData) {
  const res = await api.post("/auth/register", userData);
  return saveSession(responseData(res));
}

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem("tenawork.user") || "null");
  } catch {
    return null;
  }
}

export async function requestPasswordReset(email) {
  const res = await api.post("/auth/forgot-password", { email });
  return responseData(res);
}

export async function signOut() {
  try {
    const refreshToken = localStorage.getItem("tenawork.refreshToken");
    await api.post("/auth/logout", { refreshToken });
  } catch {
    // Ignore error if token already expired
  } finally {
    useAuthStore.getState().logout();
  }
}
