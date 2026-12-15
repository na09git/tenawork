import { create } from "zustand";
import { getErrorMessage } from "@/services/apiClient.js";
import { getMyAdminPermissions } from "@/services/adminService.js";

let inFlightPromise = null;
let inFlightUserId = null;

export const useAdminPermissionsStore = create((set, get) => ({
  adminRole: null,
  permissions: [],
  loadedUserId: null,
  loading: false,
  error: null,

  fetchPermissions: async ({ userId, force = false } = {}) => {
    if (!userId) return { adminRole: null, permissions: [] };

    if (!force && get().loadedUserId === userId && !get().error) {
      return {
        adminRole: get().adminRole,
        permissions: get().permissions,
      };
    }

    if (inFlightPromise && inFlightUserId === userId) {
      return inFlightPromise;
    }

    inFlightUserId = userId;
    set((state) => ({
      loading: state.loadedUserId !== userId,
      error: null,
    }));

    inFlightPromise = (async () => {
      try {
        const data = await getMyAdminPermissions();
        const adminRole = data?.admin_role || null;
        const permissions = Array.isArray(data?.permissions)
          ? data.permissions
          : [];
        set({
          adminRole,
          permissions,
          loadedUserId: userId,
          loading: false,
          error: null,
        });
        return { adminRole, permissions };
      } catch (err) {
        set({
          loading: false,
          error: getErrorMessage(err) || "Could not load admin permissions.",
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
      adminRole: null,
      permissions: [],
      loadedUserId: null,
      loading: false,
      error: null,
    });
  },
}));
