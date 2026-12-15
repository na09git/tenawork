import { create } from "zustand";
import { getErrorMessage } from "@/services/apiClient.js";
import { getMyVerificationStatus } from "@/services/verificationService.js";

let inFlightPromise = null;
let inFlightUserId = null;

export const useVerificationStore = create((set, get) => ({
  data: null,
  loadedUserId: null,
  loading: false,
  error: null,

  setData: (data, userId = null) =>
    set((state) => ({
      data,
      loadedUserId: userId ?? state.loadedUserId,
      loading: false,
      error: null,
    })),

  fetchStatus: async ({ userId, force = false } = {}) => {
    if (!userId) return null;

    if (
      !force &&
      get().loadedUserId === userId &&
      get().data &&
      !get().error
    ) {
      return get().data;
    }

    if (inFlightPromise && inFlightUserId === userId) {
      return inFlightPromise;
    }

    inFlightUserId = userId;
    set((state) => ({
      loading: !state.data || state.loadedUserId !== userId,
      error: null,
    }));

    inFlightPromise = (async () => {
      try {
        const data = await getMyVerificationStatus();
        set({
          data,
          loadedUserId: userId,
          loading: false,
          error: null,
        });
        return data;
      } catch (err) {
        const message =
          getErrorMessage(err) || "Could not load your verification status.";
        set({
          loading: false,
          error: message,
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
      data: null,
      loadedUserId: null,
      loading: false,
      error: null,
    });
  },
}));
