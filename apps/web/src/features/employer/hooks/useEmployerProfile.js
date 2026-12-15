import { useCallback, useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore.js";
import { useEmployerProfileStore } from "@/store/useEmployerProfileStore.js";

export function useEmployerProfile() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);

  const profile = useEmployerProfileStore((s) => s.profile);
  const loadedUserId = useEmployerProfileStore((s) => s.loadedUserId);
  const loading = useEmployerProfileStore((s) => s.loading);
  const notFound = useEmployerProfileStore((s) => s.notFound);
  const error = useEmployerProfileStore((s) => s.error);
  const fetchProfile = useEmployerProfileStore((s) => s.fetchProfile);
  const setStoreProfile = useEmployerProfileStore((s) => s.setProfile);

  const userId = user?.id ? String(user.id) : null;
  const isEmployer = Boolean(userId && token && user?.role === "EMPLOYER");

  useEffect(() => {
    if (!isEmployer) return;
    fetchProfile({ userId, force: false });
  }, [isEmployer, userId, fetchProfile]);

  const refresh = useCallback(async () => {
    if (!isEmployer) return null;
    return fetchProfile({ userId, force: true });
  }, [isEmployer, userId, fetchProfile]);

  const setProfile = useCallback(
    (nextProfile) => {
      setStoreProfile(nextProfile, userId);
    },
    [setStoreProfile, userId],
  );

  const scopedProfile = loadedUserId === userId ? profile : null;

  return {
    profile: scopedProfile,
    loading: isEmployer ? loading : false,
    notFound: isEmployer ? notFound : false,
    error: isEmployer ? error : null,
    refresh,
    setProfile,
  };
}

export default useEmployerProfile;
