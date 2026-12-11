import api, { responseData } from "./apiClient.js";

function saveSession(payload) {
  const data = payload?.data || payload;
  if (data?.accessToken)
    localStorage.setItem("tenawork.accessToken", data.accessToken);
  if (data?.user)
    localStorage.setItem("tenawork.user", JSON.stringify(data.user));
  return data;
}

export async function signIn(credentials) {
  return saveSession(responseData(await api.post("/auth/login", credentials)));
}

export async function signUp(userData) {
  return saveSession(responseData(await api.post("/auth/register", userData)));
}

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem("tenawork.user") || "null");
  } catch {
    return null;
  }
}

export function signOut() {
  localStorage.removeItem("tenawork.accessToken");
  localStorage.removeItem("tenawork.user");
}
