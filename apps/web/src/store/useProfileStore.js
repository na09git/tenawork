import { create } from "zustand";

let inFlightPromise = null;
let inFlightUserId = null;

export const useProfileStore = create((set) => ({
  profile: null,
  loadedUserId: null,
  notFound: false,
  loading: false,
  error: null,

  setProfileData: (profile, userId, { notFound = false } = {}) =>
    set({
      profile,
      loadedUserId: userId,
      notFound,
      loading: false,
      error: null,
    }),

  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error, loading: false }),

  reset: () => {
    inFlightPromise = null;
    inFlightUserId = null;
    set({
      profile: null,
      loadedUserId: null,
      notFound: false,
      loading: false,
      error: null,
    });
  },
}));

export function getInFlightProfileFetch(userId) {
  return inFlightUserId === userId ? inFlightPromise : null;
}

export function setInFlightProfileFetch(userId, promise) {
  inFlightUserId = userId;
  inFlightPromise = promise;
}
