import { create } from "zustand";
import { useEmployerProfileStore } from "./useEmployerProfileStore.js";
import { useMessagingStore } from "./useMessagingStore.js";
import { useProfileStore } from "./useProfileStore.js";
import { useSavedJobsStore } from "./useSavedJobsStore.js";
import { useVerificationStore } from "./useVerificationStore.js";
import { useWizardStore } from "./useWizardStore.js";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("tenawork.user") || "null");
  } catch {
    return null;
  }
}

export const useAuthStore = create((set, get) => ({
  // Hydrates synchronously on page refresh (never null on first render if logged in)
  user: getStoredUser(),
  token: localStorage.getItem("tenawork.accessToken") || null,
  refreshToken: localStorage.getItem("tenawork.refreshToken") || null,
  isLoading: false,

  // Actions
  setAuth: (user, token, refreshToken) => {
    const previousUserId = get().user?.id;
    if (previousUserId && user?.id && previousUserId !== user.id) {
      useWizardStore.getState().reset();
      useProfileStore.getState().reset();
      useSavedJobsStore.getState().reset();
      useMessagingStore.getState().reset();
      useVerificationStore.getState().reset();
      useEmployerProfileStore.getState().reset();
    }
    if (token) localStorage.setItem("tenawork.accessToken", token);
    if (refreshToken)
      localStorage.setItem("tenawork.refreshToken", refreshToken);
    if (user) {
      localStorage.setItem("tenawork.user", JSON.stringify(user));
      localStorage.setItem("tenawork.hasSignedIn", "true");
    }

    set({
      user: user ?? get().user,
      token: token ?? get().token,
      refreshToken: refreshToken ?? get().refreshToken,
      isLoading: false,
    });
  },

  updateUser: (partialUser) =>
    set((state) => {
      const updated = state.user ? { ...state.user, ...partialUser } : null;
      if (updated) {
        localStorage.setItem("tenawork.user", JSON.stringify(updated));
      }
      return { user: updated };
    }),

  logout: () => {
    localStorage.removeItem("tenawork.accessToken");
    localStorage.removeItem("tenawork.refreshToken");
    localStorage.removeItem("tenawork.user");
    localStorage.removeItem("tenawork-auth"); // Clean up old persist key if present
    useWizardStore.getState().reset();
    useProfileStore.getState().reset();
    useSavedJobsStore.getState().reset();
    useMessagingStore.getState().reset();
    useVerificationStore.getState().reset();
    useEmployerProfileStore.getState().reset();
    set({
      user: null,
      token: null,
      refreshToken: null,
      isLoading: false,
    });
  },

  setLoading: (isLoading) => set({ isLoading }),

  // Helper getters
  isAuthenticated: () => {
    const token = get().token || localStorage.getItem("tenawork.accessToken");
    const user = get().user || getStoredUser();
    return Boolean(token && user);
  },

  hasRole: (role) => get().user?.role === role,
}));
