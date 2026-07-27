import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  MessageSquare,
  Send,
  ArrowLeft,
  CheckCheck,
  Loader2,
  Inbox,
} from "lucide-react";
import Button from "@/components/ui/button/Button";
import Textarea from "@/components/ui/textarea/Textarea";
import Badge from "@/components/ui/badge/Badge";
import { useAuth } from "@/contexts/AuthContext";
import {
  getConversations,
  getMessages,
  sendMessage,
  markAsRead,
} from "@/services/conversationService";
import toast from "react-hot-toast";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function formatRelativeTime(dateStr) {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatMessageTime(dateStr) {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMessageDate(dateStr) {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

// Group messages by date for the date-separator treatment
function groupByDate(messages) {
  const groups = [];
  let currentDate = null;
  for (const msg of messages) {
    const d = formatMessageDate(msg.createdAt);
    if (d !== currentDate) {
      groups.push({ type: "divider", label: d, key: `divider-${msg.createdAt}` });
      currentDate = d;
    }
    groups.push({ type: "message", ...msg });
  }
  return groups;
}

// ---------------------------------------------------------------------------
// Avatar initials helper
// ---------------------------------------------------------------------------
function Initials({ name, size = "md" }) {
  const parts = (name || "?").trim().split(/\s+/);
  const letters = parts.length >= 2
    ? parts[0][0] + parts[parts.length - 1][0]
    : (parts[0] || "?").substring(0, 2);
  const sizeClass = size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";
  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-sans font-semibold uppercase text-brand-700`}
      aria-hidden="true"
    >
      {letters.toUpperCase()}
    </div>
  );
}

// ---------------------------------------------------------------------------
// ConversationListItem
// ---------------------------------------------------------------------------
function ConversationListItem({ conv, isActive, onClick }) {
  const hasUnread = conv.unreadCount > 0;

  return (
    <button
      onClick={onClick}
      className={`w-full rounded-xl px-4 py-3 text-left transition-all ${
        isActive
          ? "bg-brand-50 ring-1 ring-brand-200"
          : "hover:bg-slate-50"
      }`}
      aria-current={isActive ? "page" : undefined}
    >
      <div className="flex items-start gap-3">
        <Initials name={conv.otherParticipant?.displayName} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`truncate font-sans text-sm ${
                hasUnread ? "font-semibold text-ink" : "font-medium text-slate-700"
              }`}
            >
              {conv.otherParticipant?.displayName}
            </span>
            <span className="shrink-0 font-sans text-xs text-slate-400">
              {formatRelativeTime(conv.lastMessageAt)}
            </span>
          </div>

          {conv.jobTitle && (
            <div className="mt-0.5 truncate font-sans text-xs text-brand-600">
              {conv.jobTitle}
            </div>
          )}

          <div className="mt-1 flex items-center justify-between gap-2">
            <p
              className={`truncate font-sans text-xs ${
                hasUnread ? "font-medium text-slate-700" : "text-slate-400"
              }`}
            >
              {conv.lastMessagePreview || "No messages yet"}
            </p>
            {hasUnread && (
              <span className="shrink-0 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 font-sans text-xs font-semibold text-white">
                {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}

// ---------------------------------------------------------------------------
// MessageBubble
// ---------------------------------------------------------------------------
function MessageBubble({ item }) {
  const isOwn = item.isOwn;
  return (
    <div className={`flex items-end gap-2 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
      {!isOwn && (
        <Initials name={item.senderName} size="sm" />
      )}
      <div
        className={`group relative max-w-[72%] rounded-2xl px-4 py-2.5 ${
          isOwn
            ? "rounded-br-sm bg-brand-600 text-white"
            : "rounded-bl-sm bg-white text-ink ring-1 ring-slate-100 shadow-sm"
        }`}
      >
        <p className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
          {item.body}
        </p>
        <div
          className={`mt-1 flex items-center gap-1 font-sans text-[10px] ${
            isOwn ? "justify-end text-brand-200" : "text-slate-400"
          }`}
        >
          <span>{formatMessageTime(item.createdAt)}</span>
          {isOwn && item.readAt && (
            <CheckCheck className="h-3 w-3" aria-label="Read" />
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ThreadView — the right pane
// ---------------------------------------------------------------------------
function ThreadView({ conversation, currentUserId }) {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const pollingRef = useRef(null);
  const latestMsgIdRef = useRef(null);

  const conversationId = conversation?.id;

  const fetchMessages = useCallback(
    async (silent = false) => {
      if (!conversationId) return;
      try {
        if (!silent) setIsLoading(true);
        const res = await getMessages(conversationId);
        setMessages(res.data || []);
        setError(null);

        // Mark as read whenever we open / poll
        markAsRead(conversationId).catch(() => {});
      } catch (err) {
        if (!silent) setError("Failed to load messages.");
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [conversationId]
  );

  // Initial load + polling
  useEffect(() => {
    if (!conversationId) return;
    setMessages([]);
    setIsLoading(true);
    setError(null);
    fetchMessages();

    // Poll every 7 seconds
    pollingRef.current = setInterval(() => fetchMessages(true), 7000);
    return () => clearInterval(pollingRef.current);
  }, [conversationId, fetchMessages]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    const msgs = messages;
    if (!msgs.length) return;
    const last = msgs[msgs.length - 1];
    if (last?.id !== latestMsgIdRef.current) {
      latestMsgIdRef.current = last?.id;
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleSend = async (e) => {
    e?.preventDefault();
    const body = draftText.trim();
    if (!body || isSending) return;

    setIsSending(true);
    try {
      const newMsg = await sendMessage(conversationId, body);
      setMessages((prev) => [...prev, newMsg]);
      setDraftText("");
      textareaRef.current?.focus();
    } catch (err) {
      toast.error("Failed to send message. Please try again.");
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!conversation) return null;

  const otherName = conversation.otherParticipant?.displayName || "Conversation";
  const grouped = groupByDate(messages);

  return (
    <div className="flex h-full flex-col">
      {/* Thread header */}
      <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-5 py-4">
        <Initials name={otherName} />
        <div className="min-w-0">
          <h2 className="truncate font-sans font-semibold text-ink">{otherName}</h2>
          {conversation.jobTitle && (
            <p className="truncate font-sans text-xs text-slate-500">
              Re: {conversation.jobTitle}
            </p>
          )}
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {isLoading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
          </div>
        ) : error ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <div className="rounded-full bg-rose-50 p-3">
              <MessageSquare className="h-6 w-6 text-rose-400" />
            </div>
            <p className="font-sans text-sm text-slate-500">{error}</p>
            <Button variant="outline" size="sm" onClick={() => fetchMessages()}>
              Retry
            </Button>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <div className="rounded-full bg-brand-50 p-4">
              <MessageSquare className="h-7 w-7 text-brand-400" />
            </div>
            <p className="font-sans text-sm font-medium text-slate-500">
              No messages yet
            </p>
            <p className="font-sans text-xs text-slate-400">
              Send the first message to start the conversation.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {grouped.map((item) =>
              item.type === "divider" ? (
                <div
                  key={item.key}
                  className="flex items-center gap-3 py-2"
                  aria-label={item.label}
                >
                  <div className="h-px flex-1 bg-slate-100" />
                  <span className="font-sans text-xs text-slate-400">{item.label}</span>
                  <div className="h-px flex-1 bg-slate-100" />
                </div>
              ) : (
                <MessageBubble key={item.id} item={item} />
              )
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-slate-100 bg-white px-4 py-3">
        <form onSubmit={handleSend} className="flex items-end gap-3">
          <div className="flex-1">
            <Textarea
              ref={textareaRef}
              id="message-composer"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
              rows={2}
              className="resize-none"
              disabled={isSending}
              aria-label="Message composer"
            />
          </div>
          <Button
            type="submit"
            disabled={!draftText.trim() || isSending}
            className="mb-0.5 shrink-0 !bg-brand-600 font-sans font-medium !text-white hover:!bg-brand-700 disabled:opacity-50"
            aria-label="Send message"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MessagesPage — the main page (role-aware, two-pane on desktop)
// ---------------------------------------------------------------------------
export default function MessagesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [conversations, setConversations] = useState([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState(null);
  const [activeId, setActiveId] = useState(searchParams.get("conversation") || null);
  // On mobile, show either list or thread
  const [mobileView, setMobileView] = useState(activeId ? "thread" : "list");

  const isEmployer = user?.role === "EMPLOYER";

  // Fetch conversation list
  const fetchList = useCallback(async () => {
    try {
      const data = await getConversations();
      setConversations(data || []);
      setListError(null);
    } catch {
      setListError("Could not load conversations.");
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    fetchList();
    // Refresh list every 15s to update unread badges
    const t = setInterval(fetchList, 15000);
    return () => clearInterval(t);
  }, [fetchList]);

  // If a ?conversation=id param is present, open that thread immediately
  useEffect(() => {
    const convId = searchParams.get("conversation");
    if (convId && convId !== activeId) {
      setActiveId(convId);
      setMobileView("thread");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeConversation = conversations.find((c) => c.id === activeId) || null;

  const handleSelectConversation = (conv) => {
    setActiveId(conv.id);
    setMobileView("thread");
    setSearchParams({ conversation: conv.id }, { replace: true });
    // Optimistically clear unread badge
    setConversations((prev) =>
      prev.map((c) => (c.id === conv.id ? { ...c, unreadCount: 0 } : c))
    );
  };

  const handleBack = () => {
    setMobileView("list");
    setSearchParams({}, { replace: true });
  };

  const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium text-ink">Messages</h1>
          <p className="mt-1 font-sans text-slate-500">
            {isEmployer
              ? "Your conversations with candidates."
              : "Messages from employers."}
          </p>
        </div>
        {totalUnread > 0 && (
          <Badge variant="default" className="bg-brand-600 text-white">
            {totalUnread} unread
          </Badge>
        )}
      </div>

      {/* Two-pane layout */}
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        {/* ---- Desktop: both panes always visible ---- */}
        <div className="hidden md:grid md:grid-cols-[320px_1fr]" style={{ minHeight: "600px" }}>
          {/* Left: conversation list */}
          <div className="flex flex-col border-r border-slate-100">
            <div className="shrink-0 border-b border-slate-100 px-5 py-4">
              <h2 className="font-sans text-sm font-semibold uppercase tracking-wide text-slate-400">
                Conversations
              </h2>
            </div>
            <div className="flex-1 overflow-y-auto px-2 py-2">
              {isLoadingList ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
                </div>
              ) : listError ? (
                <div className="px-3 py-8 text-center">
                  <p className="font-sans text-sm text-slate-500">{listError}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={fetchList}
                  >
                    Retry
                  </Button>
                </div>
              ) : conversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="mb-3 rounded-full bg-slate-50 p-4">
                    <Inbox className="h-7 w-7 text-slate-300" aria-hidden="true" />
                  </div>
                  <p className="font-sans text-sm font-medium text-slate-500">
                    No conversations yet
                  </p>
                  <p className="mt-1 font-sans text-xs text-slate-400">
                    {isEmployer
                      ? "Contact a candidate from the Candidates page to start a thread."
                      : "When an employer reaches out, their message will appear here."}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {conversations.map((conv) => (
                    <ConversationListItem
                      key={conv.id}
                      conv={conv}
                      isActive={conv.id === activeId}
                      onClick={() => handleSelectConversation(conv)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: thread view */}
          <div className="flex flex-col" style={{ height: "600px" }}>
            {activeConversation ? (
              <ThreadView
                conversation={activeConversation}
                currentUserId={user?.id}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                <div className="rounded-full bg-brand-50 p-5">
                  <MessageSquare className="h-8 w-8 text-brand-400" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-sans font-semibold text-slate-600">
                    Select a conversation
                  </p>
                  <p className="mt-1 font-sans text-sm text-slate-400">
                    Choose a thread on the left to read and reply to messages.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ---- Mobile: single-pane with back navigation ---- */}
        <div className="md:hidden" style={{ minHeight: "70vh" }}>
          {mobileView === "list" ? (
            <div className="flex flex-col" style={{ minHeight: "70vh" }}>
              <div className="shrink-0 border-b border-slate-100 px-5 py-4">
                <h2 className="font-sans text-sm font-semibold uppercase tracking-wide text-slate-400">
                  Conversations
                </h2>
              </div>
              <div className="flex-1 overflow-y-auto px-2 py-2">
                {isLoadingList ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
                  </div>
                ) : listError ? (
                  <div className="px-3 py-8 text-center">
                    <p className="font-sans text-sm text-slate-500">{listError}</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={fetchList}>
                      Retry
                    </Button>
                  </div>
                ) : conversations.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="mb-3 rounded-full bg-slate-50 p-4">
                      <Inbox className="h-7 w-7 text-slate-300" aria-hidden="true" />
                    </div>
                    <p className="font-sans text-sm font-medium text-slate-500">
                      No conversations yet
                    </p>
                    <p className="mt-1 max-w-xs font-sans text-xs text-slate-400">
                      {isEmployer
                        ? "Contact a candidate from the Candidates page to start a thread."
                        : "When an employer reaches out, their message will appear here."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {conversations.map((conv) => (
                      <ConversationListItem
                        key={conv.id}
                        conv={conv}
                        isActive={false}
                        onClick={() => handleSelectConversation(conv)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col" style={{ height: "75vh" }}>
              {/* Mobile back button */}
              <div className="shrink-0 border-b border-slate-100 px-4 py-3">
                <button
                  onClick={handleBack}
                  className="flex items-center gap-2 font-sans text-sm font-medium text-slate-500 transition-colors hover:text-ink"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back to conversations
                </button>
              </div>
              {activeConversation && (
                <ThreadView
                  conversation={activeConversation}
                  currentUserId={user?.id}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
