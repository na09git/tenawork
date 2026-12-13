import { create } from "zustand";

let inFlightSavedPromise = null;
let inFlightSavedUserId = null;

export const useSavedJobsStore = create((set) => ({
  savedJobs: [],
  loadedUserId: null,
  loading: false,
  error: null,
  pendingIds: {},

  setSavedJobs: (savedJobs, userId) =>
    set({
      savedJobs: Array.isArray(savedJobs) ? savedJobs : [],
      loadedUserId: userId,
      loading: false,
      error: null,
    }),

  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error, loading: false }),

  setPending: (jobId, isPending) =>
    set((state) => {
      const next = { ...state.pendingIds };
      if (isPending) next[String(jobId)] = true;
      else delete next[String(jobId)];
      return { pendingIds: next };
    }),

  applyOptimisticAdd: (job) =>
    set((state) => {
      const id = String(job.id ?? job.job_id);
      if (state.savedJobs.some((item) => String(item.id) === id)) {
        return state;
      }
      const normalized = {
        ...job,
        id,
        savedAt: job.savedAt || new Date().toISOString(),
        is_active: job.is_active !== false,
      };
      return { savedJobs: [normalized, ...state.savedJobs] };
    }),

  applyOptimisticRemove: (jobId) =>
    set((state) => ({
      savedJobs: state.savedJobs.filter(
        (item) => String(item.id) !== String(jobId),
      ),
    })),

  replaceSavedJob: (savedJob) =>
    set((state) => {
      if (!savedJob?.id) return state;
      const id = String(savedJob.id);
      const exists = state.savedJobs.some((item) => String(item.id) === id);
      return {
        savedJobs: exists
          ? state.savedJobs.map((item) =>
              String(item.id) === id ? savedJob : item,
            )
          : [savedJob, ...state.savedJobs],
      };
    }),

  restoreSnapshot: (previousJobs) =>
    set({
      savedJobs: Array.isArray(previousJobs) ? previousJobs : [],
    }),

  reset: () => {
    inFlightSavedPromise = null;
    inFlightSavedUserId = null;
    set({
      savedJobs: [],
      loadedUserId: null,
      loading: false,
      error: null,
      pendingIds: {},
    });
  },
}));

export function getInFlightSavedJobsFetch(userId) {
  return inFlightSavedUserId === userId ? inFlightSavedPromise : null;
}

export function setInFlightSavedJobsFetch(userId, promise) {
  inFlightSavedUserId = userId;
  inFlightSavedPromise = promise;
}
