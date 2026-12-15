import { create } from "zustand";
import { getErrorMessage } from "@/services/apiClient.js";
import { getEmployerProfile } from "@/services/employerService.js";

let inFlightPromise = null;
let inFlightUserId = null;

export const useEmployerProfileStore = create((set, get) => ({
  profile: null,
  loadedUserId: null,
  loading: false,
  notFound: false,
  error: null,

  setProfile: (profile, userId = null) =>
    set((state) => ({
      profile,
      loadedUserId: userId ?? state.loadedUserId,
      loading: false,
      notFound: false,
      error: null,
    })),

  fetchProfile: async ({ userId, force = false } = {}) => {
    if (!userId) return null;

    if (
      !force &&
      get().loadedUserId === userId &&
      (get().profile !== null || get().notFound) &&
      !get().error
    ) {
      return get().profile;
    }

    if (inFlightPromise && inFlightUserId === userId) {
      return inFlightPromise;
    }

    inFlightUserId = userId;
    set((state) => ({
      loading: !state.profile || state.loadedUserId !== userId,
      error: null,
    }));

    inFlightPromise = (async () => {
      try {
        const data = await getEmployerProfile();
        set({
          profile: data || null,
          loadedUserId: userId,
          loading: false,
          notFound: false,
          error: null,
        });
        return data || null;
      } catch (err) {
        if (err?.response?.status === 404) {
          set({
            profile: null,
            loadedUserId: userId,
            loading: false,
            notFound: true,
            error: null,
          });
          return null;
        }
        set({
          loading: false,
          notFound: false,
          error:
            getErrorMessage(err) || "Could not load your institution profile.",
        });
        return null;
      } finally {
        if (inFlightUserId === userId) {
          inFlightPromise = null;
          inFlightUserId = null;
        }
      }
    })();

    return inFlightPromise;
  },

  reset: () => {
    inFlightPromise = null;
    inFlightUserId = null;
    set({
      profile: null,
      loadedUserId: null,
      loading: false,
      notFound: false,
      error: null,
    });
  },
}));
