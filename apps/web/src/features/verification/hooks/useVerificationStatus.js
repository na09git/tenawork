import { useCallback, useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore.js";
import { useVerificationStore } from "@/store/useVerificationStore.js";

export default function useVerificationStatus() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const updateUser = useAuthStore((s) => s.updateUser);

  const data = useVerificationStore((s) => s.data);
  const loadedUserId = useVerificationStore((s) => s.loadedUserId);
  const loading = useVerificationStore((s) => s.loading);
  const error = useVerificationStore((s) => s.error);
  const fetchStatus = useVerificationStore((s) => s.fetchStatus);
  const setStoreData = useVerificationStore((s) => s.setData);

  const userId = user?.id ? String(user.id) : null;
  const canFetch = Boolean(
    userId &&
      token &&
      (user?.role === "EMPLOYEE" || user?.role === "EMPLOYER"),
  );

  const refresh = useCallback(
    async ({ force = true } = {}) => {
      if (!canFetch) return null;
      const result = await fetchStatus({ userId, force });
      if (
        result &&
        typeof result.is_email_verified === "boolean" &&
        user?.is_email_verified !== result.is_email_verified
      ) {
        updateUser({ is_email_verified: result.is_email_verified });
      }
      return result;
    },
    [canFetch, fetchStatus, updateUser, user?.is_email_verified, userId],
  );

  useEffect(() => {
    if (!canFetch) return;
    fetchStatus({ userId, force: false }).then((result) => {
      if (
        result &&
        typeof result.is_email_verified === "boolean" &&
        user?.is_email_verified !== result.is_email_verified
      ) {
        updateUser({ is_email_verified: result.is_email_verified });
      }
    });
  }, [canFetch, fetchStatus, updateUser, user?.is_email_verified, userId]);

  const setStatusData = useCallback(
    (nextData) => {
      setStoreData(nextData, userId);
    },
    [setStoreData, userId],
  );

  const scopedData = loadedUserId === userId ? data : null;

  return {
    statusData: scopedData,
    loading: canFetch ? loading : false,
    error: canFetch ? error : null,
    refresh,
    setStatusData,
  };
}
