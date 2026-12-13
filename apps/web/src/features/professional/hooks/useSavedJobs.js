import { useCallback, useEffect } from "react";
import { toast } from "sonner";
import { getErrorMessage } from "@/services/apiClient";
import {
  getSavedJobs,
  saveJob,
  unsaveJob,
} from "@/services/savedJobService";
import { useAuthStore } from "@/store/useAuthStore";
import {
  getInFlightSavedJobsFetch,
  setInFlightSavedJobsFetch,
  useSavedJobsStore,
} from "@/store/useSavedJobsStore";

export function fetchSharedSavedJobs(userId, force = false) {
  if (!userId) return Promise.resolve([]);

  const state = useSavedJobsStore.getState();
  if (!force && state.loadedUserId === userId && !state.error) {
    return Promise.resolve(state.savedJobs);
  }

  const existing = getInFlightSavedJobsFetch(userId);
  if (existing) return existing;

  state.setLoading(true);

  const promise = getSavedJobs()
    .then((rows) => {
      if (useAuthStore.getState().user?.id !== userId) return [];
      const list = Array.isArray(rows) ? rows : [];
      useSavedJobsStore.getState().setSavedJobs(list, userId);
      return list;
    })
    .catch((err) => {
      if (
        err?.response?.status === 401 ||
        useAuthStore.getState().user?.id !== userId
      ) {
        useSavedJobsStore.getState().setLoading(false);
        return [];
      }
      useSavedJobsStore
        .getState()
        .setError(getErrorMessage(err) || "Could not load saved jobs.");
      return [];
    })
    .finally(() => {
      if (getInFlightSavedJobsFetch(userId) === promise) {
        setInFlightSavedJobsFetch(null, null);
      }
    });

  setInFlightSavedJobsFetch(userId, promise);
  return promise;
}

export default function useSavedJobs() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const isEmployee = Boolean(user && token && user.role === "EMPLOYEE");
  const userId = isEmployee ? user.id : null;

  const savedJobs = useSavedJobsStore((s) => s.savedJobs);
  const loadedUserId = useSavedJobsStore((s) => s.loadedUserId);
  const loading = useSavedJobsStore((s) => s.loading);
  const error = useSavedJobsStore((s) => s.error);
  const pendingIds = useSavedJobsStore((s) => s.pendingIds);

  useEffect(() => {
    if (!userId) return;
    if (loadedUserId === userId) return;
    fetchSharedSavedJobs(userId, false);
  }, [userId, loadedUserId]);

  const retry = useCallback(() => {
    if (!userId) return Promise.resolve([]);
    return fetchSharedSavedJobs(userId, true);
  }, [userId]);

  const canToggle =
    Boolean(userId) && !loading && !error && loadedUserId === userId;

  const isSaved = useCallback(
    (jobId) => savedJobs.some((item) => String(item.id) === String(jobId)),
    [savedJobs],
  );

  const toggleSave = useCallback(
    async (job) => {
      const jobId = String(job?.id ?? job?.job_id ?? "");
      if (!jobId || !canToggle) return { ok: false, authRequired: false };

      const store = useSavedJobsStore.getState();
      if (store.pendingIds[jobId]) return { ok: false, authRequired: false };

      const currentlySaved = store.savedJobs.some(
        (item) => String(item.id) === jobId,
      );
      const snapshot = store.savedJobs;

      store.setPending(jobId, true);
      if (currentlySaved) {
        store.applyOptimisticRemove(jobId);
      } else {
        store.applyOptimisticAdd({ ...job, id: jobId });
      }

      try {
        if (currentlySaved) {
          await unsaveJob(jobId);
        } else {
          const saved = await saveJob(jobId);
          if (saved) {
            useSavedJobsStore.getState().replaceSavedJob(saved);
          }
        }
        return { ok: true, authRequired: false };
      } catch (err) {
        useSavedJobsStore.getState().restoreSnapshot(snapshot);
        if (err?.response?.status === 401 || !useAuthStore.getState().user) {
          return { ok: false, authRequired: true };
        }
        toast.error(
          getErrorMessage(err) || "Could not update saved job. Please try again.",
        );
        return { ok: false, authRequired: false };
      } finally {
        useSavedJobsStore.getState().setPending(jobId, false);
      }
    },
    [canToggle],
  );

  const effectiveLoading =
    Boolean(userId) && (loading || (loadedUserId !== userId && !error));

  return {
    savedJobs,
    loading: effectiveLoading,
    error,
    canToggle,
    pendingIds,
    isSaved,
    toggleSave,
    retry,
  };
}
