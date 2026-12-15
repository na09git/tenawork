import { useCallback, useEffect } from "react";
import { useAdminPermissionsStore } from "@/store/useAdminPermissionsStore.js";
import { useAuthStore } from "@/store/useAuthStore.js";

export function useAdminPermissions() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const userId = user?.id ? String(user.id) : null;
  const isAdmin = Boolean(userId && token && user?.role === "ADMIN");

  const adminRole = useAdminPermissionsStore((s) => s.adminRole);
  const permissions = useAdminPermissionsStore((s) => s.permissions);
  const loadedUserId = useAdminPermissionsStore((s) => s.loadedUserId);
  const loading = useAdminPermissionsStore((s) => s.loading);
  const error = useAdminPermissionsStore((s) => s.error);
  const fetchPermissions = useAdminPermissionsStore((s) => s.fetchPermissions);

  useEffect(() => {
    if (!isAdmin) return;
    fetchPermissions({ userId, force: false });
  }, [isAdmin, userId, fetchPermissions]);

  const scopedPermissions =
    isAdmin && loadedUserId === userId ? permissions : [];
  const scopedAdminRole =
    isAdmin && loadedUserId === userId
      ? adminRole
      : isAdmin
        ? user?.admin_role || null
        : null;

  const hasPermission = useCallback(
    (permission) => {
      if (!permission) return true;
      return scopedPermissions.includes(permission);
    },
    [scopedPermissions],
  );

  const hasAnyPermission = useCallback(
    (list = []) => {
      if (!Array.isArray(list) || list.length === 0) return true;
      return list.some((perm) => scopedPermissions.includes(perm));
    },
    [scopedPermissions],
  );

  const refresh = useCallback(async () => {
    if (!isAdmin) return null;
    return fetchPermissions({ userId, force: true });
  }, [isAdmin, userId, fetchPermissions]);

  return {
    adminRole: scopedAdminRole,
    permissions: scopedPermissions,
    loaded: isAdmin && loadedUserId === userId,
    loading: isAdmin ? loading : false,
    error: isAdmin ? error : null,
    hasPermission,
    hasAnyPermission,
    refresh,
  };
}

export default useAdminPermissions;
