import { useCallback, useEffect } from "react";
import { getErrorMessage } from "@/services/apiClient";
import { getEmployeeProfile } from "@/services/employeeService";
import { useAuthStore } from "@/store/useAuthStore";
import {
  getInFlightProfileFetch,
  setInFlightProfileFetch,
  useProfileStore,
} from "@/store/useProfileStore";

export function fetchSharedEmployeeProfile(userId, force = false) {
  if (!userId) return Promise.resolve(null);

  const state = useProfileStore.getState();
  if (!force && state.loadedUserId === userId && !state.error) {
    return Promise.resolve(state.profile);
  }

  const existing = getInFlightProfileFetch(userId);
  if (existing) {
    return existing;
  }

  state.setLoading(true);

  const promise = getEmployeeProfile()
    .then((profile) => {
      // Ignore result if user logged out or switched mid-flight
      if (useAuthStore.getState().user?.id !== userId) return null;
      useProfileStore.getState().setProfileData(profile, userId, {
        notFound: false,
      });
      if (profile) {
        useAuthStore.getState().updateUser({
          profileCompletion: profile.profileCompletion,
          clinical_specialty: profile.clinical_specialty,
        });
      }
      return profile;
    })
    .catch((err) => {
      if (useAuthStore.getState().user?.id !== userId) return null;
      if (err.response?.status === 404) {
        useProfileStore.getState().setProfileData(null, userId, {
          notFound: true,
        });
        useAuthStore.getState().updateUser({ profileCompletion: 0 });
        return null;
      }
      useProfileStore
        .getState()
        .setError(getErrorMessage(err) || "Could not load your profile.");
      return null;
    })
    .finally(() => {
      if (getInFlightProfileFetch(userId) === promise) {
        setInFlightProfileFetch(null, null);
      }
    });

  setInFlightProfileFetch(userId, promise);
  return promise;
}

export default function useEmployeeProfile() {
  const user = useAuthStore((s) => s.user);
  const isEmployee = user?.role === "EMPLOYEE";
  const userId = isEmployee ? user?.id : null;

  const profile = useProfileStore((s) => s.profile);
  const loadedUserId = useProfileStore((s) => s.loadedUserId);
  const notFound = useProfileStore((s) => s.notFound);
  const loading = useProfileStore((s) => s.loading);
  const error = useProfileStore((s) => s.error);

  useEffect(() => {
    if (!userId) return;
    if (loadedUserId === userId) return;
    fetchSharedEmployeeProfile(userId, false);
  }, [userId, loadedUserId]);

  const retry = useCallback(() => {
    if (!userId) return Promise.resolve(null);
    return fetchSharedEmployeeProfile(userId, true);
  }, [userId]);

  const effectiveLoading = Boolean(userId) && (loading || loadedUserId !== userId && !error);

  return {
    profile,
    notFound,
    loading: effectiveLoading,
    error,
    retry,
  };
}
