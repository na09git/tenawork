import { useCallback, useEffect, useMemo } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useAuthStore } from "@/store/useAuthStore";
import {
  countUnreadMessages,
  useMessagingStore,
} from "@/store/useMessagingStore.js";

export const TOPBAR_MESSAGE_POLL_MS = 20000;

export default function useMessagingNotifications(messagesPath = "/pro/messages") {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ? String(user.id) : null;
  const activeConversationId = searchParams.get("conversationId") ?? "";

  const conversations = useMessagingStore((s) => s.conversations);
  const loading = useMessagingStore((s) => s.loading);
  const error = useMessagingStore((s) => s.error);
  const fetchConversations = useMessagingStore((s) => s.fetchConversations);

  const onMessagesRoute = pathname.startsWith(messagesPath);

  const handleNewUnread = useCallback(
    (conv) => {
      if (
        onMessagesRoute &&
        activeConversationId &&
        String(activeConversationId) === String(conv.id)
      ) {
        return;
      }

      const senderName = conv.otherParticipant?.displayName || "New message";
      const snippet = conv.lastMessagePreview || "Sent you a message";
      const targetUrl = `${messagesPath}?conversationId=${encodeURIComponent(conv.id)}`;

      toast.info(`New message from ${senderName}`, {
        id: `msg-${conv.id}-${conv.lastMessageAt || conv.unreadCount}`,
        description: conv.jobTitle ? `${conv.jobTitle} — ${snippet}` : snippet,
        action: {
          label: "View",
          onClick: () => navigate(targetUrl),
        },
      });
    },
    [onMessagesRoute, activeConversationId, messagesPath, navigate],
  );

  // Hydrate unread state on mount / user switch (MessagesPage handles itself when mounted)
  useEffect(() => {
    if (!userId || onMessagesRoute) return;
    fetchConversations({
      userId,
      silent: true,
      onNewUnread: handleNewUnread,
    });
  }, [userId, onMessagesRoute, fetchConversations, handleNewUnread]);

  // Background poll outside MessagesPage so unread badge & toasts stay live everywhere
  useEffect(() => {
    if (!userId || onMessagesRoute) return undefined;

    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchConversations({
        userId,
        silent: true,
        onNewUnread: handleNewUnread,
      });
    }, TOPBAR_MESSAGE_POLL_MS);

    return () => clearInterval(timer);
  }, [userId, onMessagesRoute, fetchConversations, handleNewUnread]);

  const totalUnread = useMemo(
    () => countUnreadMessages(conversations),
    [conversations],
  );

  const unreadConversations = useMemo(
    () => conversations.filter((c) => Number(c.unreadCount) > 0),
    [conversations],
  );

  const retry = useCallback(() => {
    if (!userId) return;
    fetchConversations({ userId, silent: false, force: true });
  }, [userId, fetchConversations]);

  return {
    conversations,
    unreadConversations,
    totalUnread,
    loading,
    error,
    retry,
  };
}
