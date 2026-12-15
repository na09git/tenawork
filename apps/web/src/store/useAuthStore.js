import { create } from "zustand";
import { useAdminPermissionsStore } from "./useAdminPermissionsStore.js";
import { useEmployerProfileStore } from "./useEmployerProfileStore.js";
import { useMessagingStore } from "./useMessagingStore.js";
import { useProfileStore } from "./useProfileStore.js";
import { useSavedJobsStore } from "./useSavedJobsStore.js";
import { useVerificationStore } from "./useVerificationStore.js";
import { useWizardStore } from "./useWizardStore.js";

const LEGACY_STORAGE_KEYS = [
  "tenawork.accessToken",
  "tenawork.refreshToken",
  "tenawork.user",
  "tenawork-auth",
];

export function clearLegacyAuthStorage() {
  try {
    if (typeof localStorage === "undefined") return;
    for (const key of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

function markHasSignedIn() {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("tenawork.hasSignedIn", "true");
    }
  } catch {
    // Ignore storage access errors
  }
}

function resetDomainStores() {
  useWizardStore.getState().reset();
  useProfileStore.getState().reset();
  useSavedJobsStore.getState().reset();
  useMessagingStore.getState().reset();
  useVerificationStore.getState().reset();
  useEmployerProfileStore.getState().reset();
  useAdminPermissionsStore.getState().reset();
}

// Clear any tokens left behind in localStorage from earlier builds on first load
clearLegacyAuthStorage();

export const useAuthStore = create((set, get) => ({
  // Kept strictly in memory (never read/written to localStorage)
  user: null,
  token: null,
  isLoading: false,
  authInitialized: false,

  setAuth: (user, token) => {
    const previousUserId = get().user?.id;
    if (previousUserId && user?.id && previousUserId !== user.id) {
      resetDomainStores();
    }

    clearLegacyAuthStorage();
    if (user) {
      markHasSignedIn();
    }

    set({
      user: user ?? get().user,
      token: token ?? get().token,
      isLoading: false,
      authInitialized: true,
    });
  },

  setAuthInitialized: (authInitialized = true) => set({ authInitialized }),

  updateUser: (partialUser) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...partialUser } : null,
    })),

  logout: () => {
    clearLegacyAuthStorage();
    resetDomainStores();
    set({
      user: null,
      token: null,
      isLoading: false,
      authInitialized: true,
    });
  },

  setLoading: (isLoading) => set({ isLoading }),

  isAuthenticated: () => Boolean(get().token && get().user),

  hasRole: (role) => get().user?.role === role,
}));
