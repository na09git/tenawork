import api, {
  CSRF_HEADER_NAME,
  CSRF_HEADER_VALUE,
  refreshAccessToken,
  responseData,
} from "./apiClient.js";
import { useAuthStore } from "../store/useAuthStore.js";

let startupInitPromise = null;

function saveSession(payload) {
  const data = payload?.data || payload;

  if (data?.user && data?.accessToken) {
    useAuthStore.getState().setAuth(data.user, data.accessToken);
    api.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`;
  }

  return data;
}

export async function loginUser(credentials) {
  const res = await api.post("/auth/login", credentials, {
    withCredentials: true,
  });
  return saveSession(responseData(res));
}

export async function registerUser(userData) {
  const res = await api.post("/auth/register", userData, {
    withCredentials: true,
  });
  return saveSession(responseData(res));
}

export async function updateCurrentUser(values) {
  const isMultipart =
    typeof FormData !== "undefined" && values instanceof FormData;
  const res = await api.patch("/auth/updateMe", values, {
    ...(isMultipart && {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  });
  return responseData(res);
}

export async function requestPasswordReset(email) {
  const res = await api.post("/auth/forgot-password", { email });
  return responseData(res);
}

export async function confirmPasswordReset(token, { password, passwordConfirm }) {
  const res = await api.post(
    `/auth/reset-password/${encodeURIComponent(token)}`,
    { password, passwordConfirm },
  );
  return responseData(res);
}

/**
 * Deduplicated startup session bootstrap.
 * Skips /auth/refresh for first-time visitors (no `tenawork.hasSignedIn` flag)
 * to avoid unnecessary 401s on initial page load.
 */
export async function initializeAuth() {
  const state = useAuthStore.getState();
  if (state.authInitialized) {
    return state.user;
  }

  if (startupInitPromise) {
    return startupInitPromise;
  }

  const hasSignedIn =
    typeof localStorage !== "undefined" &&
    localStorage.getItem("tenawork.hasSignedIn") === "true";

  if (!hasSignedIn) {
    useAuthStore.getState().setAuthInitialized(true);
    return null;
  }

  startupInitPromise = refreshAccessToken()
    .then(({ user }) => user)
    .catch(() => {
      delete api.defaults.headers.common.Authorization;
      useAuthStore.getState().logout();
      return null;
    });

  return startupInitPromise;
}

export function getSession() {
  return useAuthStore.getState().user;
}

export async function signOut() {
  try {
    await api.post(
      "/auth/logout",
      {},
      {
        withCredentials: true,
        headers: { [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE },
      },
    );
  } catch {
    // Ignore errors when cookie/session is already expired
  } finally {
    delete api.defaults.headers.common.Authorization;
    useAuthStore.getState().logout();
  }
}
