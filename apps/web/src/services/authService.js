import api, { responseData } from "./apiClient.js";

function saveSession(payload) {
  console.log("[AuthService] Raw payload received in saveSession:", payload);
  const data = payload?.data || payload;
  console.log("[AuthService] Extracted data:", data);

  if (data?.accessToken) {
    console.log(
      "[AuthService] Saving accessToken to localStorage:",
      data.accessToken,
    );
    localStorage.setItem("tenawork.accessToken", data.accessToken);
    console.log("[AuthService] Saved accessToken to localStorage");
  } else {
    console.warn("[AuthService] No accessToken found in response!");
  }

  if (data?.user) {
    localStorage.setItem("tenawork.user", JSON.stringify(data.user));
    console.log("[AuthService] Saved user to localStorage:", data.user);
  } else {
    console.warn("[AuthService] No user object found in response!");
  }

  return data;
}

export async function loginUser(credentials) {
  console.log("[AuthService] Attempting login with:", {
    email: credentials?.email,
  });
  try {
    const res = await api.post("/auth/login", credentials);
    console.log("[AuthService] /auth/login raw response:", res);
    return saveSession(responseData(res));
  } catch (error) {
    console.error(
      "[AuthService] Login failed:",
      error.response?.data || error.message,
    );
    throw error;
  }
}

export async function registerUser(userData) {
  console.log("[AuthService] Attempting registration with:", {
    ...userData,
    password: userData?.password ? "***" : undefined,
  });
  try {
    const res = await api.post("/auth/register", userData);
    console.log("[AuthService] /auth/register raw response:", res);
    return saveSession(responseData(res));
  } catch (error) {
    console.error(
      "[AuthService] Registration failed:",
      error.response?.data || error.message,
    );
    throw error;
  }
}

export function getSession() {
  try {
    const user = JSON.parse(localStorage.getItem("tenawork.user") || "null");
    console.log("[AuthService] Current session user:", user);
    return user;
  } catch (error) {
    console.error(
      "[AuthService] Failed to parse session from localStorage:",
      error,
    );
    return null;
  }
}

export function signOut() {
  console.log("[AuthService] Signing out and clearing session...");
  localStorage.removeItem("tenawork.accessToken");
  localStorage.removeItem("tenawork.user");
}
