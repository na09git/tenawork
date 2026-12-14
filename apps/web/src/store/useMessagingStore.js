import { create } from "zustand";
import { getErrorMessage } from "@/services/apiClient.js";
import { getConversations } from "@/services/conversationService.js";

const RATE_LIMIT_COOLDOWN_MS = 60000;

let inFlightPromise = null;
let inFlightUserId = null;
let rateLimitedUntil = 0;

export function countUnreadMessages(conversations) {
  if (!Array.isArray(conversations)) return 0;
  return conversations.reduce(
    (sum, conv) => sum + (Number(conv?.unreadCount) || 0),
    0,
  );
}

export function findNewlyUnreadConversations(prevList, nextList) {
  if (!Array.isArray(prevList) || !Array.isArray(nextList)) return [];
  const prevById = new Map(prevList.map((item) => [String(item.id), item]));

  return nextList.filter((next) => {
    const nextUnread = Number(next?.unreadCount) || 0;
    if (nextUnread <= 0) return false;

    const prev = prevById.get(String(next.id));
    if (!prev) return true;

    const prevUnread = Number(prev.unreadCount) || 0;
    if (nextUnread > prevUnread) return true;

    if (next.lastMessageAt && next.lastMessageAt !== prev.lastMessageAt) {
      return true;
    }
    return false;
  });
}

export const useMessagingStore = create((set, get) => ({
  conversations: [],
  loadedUserId: null,
  hasLoadedOnce: false,
  loading: false,
  error: null,
  lastSynced: null,
  syncFailed: false,

  markConversationReadLocally: (conversationId) =>
    set((state) => ({
      conversations: state.conversations.map((conv) =>
        String(conv.id) === String(conversationId)
          ? { ...conv, unreadCount: 0 }
          : conv,
      ),
    })),

  fetchConversations: async ({
    userId,
    silent = false,
    force = false,
    onNewUnread,
  } = {}) => {
    if (!userId) return [];

    if (!force && Date.now() < rateLimitedUntil) {
      return get().conversations;
    }

    if (inFlightPromise && inFlightUserId === userId) {
      return inFlightPromise;
    }

    const prevState = get();
    const shouldShowLoading =
      !silent && (!prevState.hasLoadedOnce || prevState.loadedUserId !== userId);

    if (shouldShowLoading) {
      set({ loading: true, error: null });
    }

    inFlightUserId = userId;
    inFlightPromise = (async () => {
      try {
        const data = await getConversations();
        const list = Array.isArray(data) ? data : [];
        const before = get();
        const canNotify =
          before.hasLoadedOnce && before.loadedUserId === userId;

        if (canNotify && typeof onNewUnread === "function") {
          const newlyUnread = findNewlyUnreadConversations(
            before.conversations,
            list,
          );
          newlyUnread.forEach((conv) => onNewUnread(conv));
        }

        set({
          conversations: list,
          loadedUserId: userId,
          hasLoadedOnce: true,
          loading: false,
          error: null,
          lastSynced: new Date(),
          syncFailed: false,
        });
        return list;
      } catch (err) {
        if (err?.response?.status === 429) {
          rateLimitedUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
        }
        const message =
          getErrorMessage(err) || "Could not load conversations.";
        if (!silent) {
          set({ loading: false, error: message });
        } else {
          set({ syncFailed: true });
        }
        return get().conversations;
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
    rateLimitedUntil = 0;
    set({
      conversations: [],
      loadedUserId: null,
      hasLoadedOnce: false,
      loading: false,
      error: null,
      lastSynced: null,
      syncFailed: false,
    });
  },
}));
