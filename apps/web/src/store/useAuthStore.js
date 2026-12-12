import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export const useAuthStore = create(
  persist(
    (set, get) => ({
      // State
      user: null, // Expected shape: { id, name, email, role: 'pro' | 'employer' | 'admin', specialty?, avatar? }
      token: null,
      isLoading: true, // Prevents RoleGuard from redirecting before localStorage hydrates

      // Actions
      setAuth: (user, token) =>
        set({
          user,
          token,
          isLoading: false,
        }),

      updateUser: (partialUser) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...partialUser } : null,
        })),

      logout: () =>
        set({
          user: null,
          token: null,
          isLoading: false,
        }),

      setLoading: (isLoading) => set({ isLoading }),

      // Helper getters
      isAuthenticated: () => Boolean(get().token && get().user),
      hasRole: (role) => get().user?.role === role,
    }),
    {
      name: "tenawork-auth", // Key stored in localStorage
      storage: createJSONStorage(() => localStorage),
      // Only persist user and token (do not persist transient loading states)
      partialize: (state) => ({
        user: state.user,
        token: state.token,
      }),
      // Automatically mark hydration complete once localStorage is read
      onRehydrateStorage: () => (state) => {
        state?.setLoading(false);
      },
    },
  ),
);
