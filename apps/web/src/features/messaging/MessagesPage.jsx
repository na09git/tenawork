import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import { ArrowLeft, Inbox, MessageSquare, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage } from "@/services/apiClient.js";
import {
  getMessages,
  markAsRead,
  sendMessage,
  startConversation,
} from "@/services/conversationService.js";
import { useAuthStore } from "@/store/useAuthStore";
import { useMessagingStore } from "@/store/useMessagingStore.js";
import ChatThread from "./components/ChatThread.jsx";
import ConversationList from "./components/ConversationList.jsx";

export const MESSAGING_POLL_INTERVAL_MS = 20000;
const RATE_LIMIT_COOLDOWN_MS = 60000;

export function findExistingCandidateConversation(
  conversations,
  { candidateId, jobId },
) {
  if (!Array.isArray(conversations) || !candidateId) return null;

  const matchingCandidate = conversations.filter(
    (c) =>
      String(c.candidateId) === String(candidateId) ||
      String(c.otherParticipant?.id) === String(candidateId),
  );
  if (matchingCandidate.length === 0) return null;

  if (jobId) {
    const exactJobMatch = matchingCandidate.find(
      (c) => String(c.jobId) === String(jobId),
    );
    if (exactJobMatch) return exactJobMatch;
  }

  return matchingCandidate[0];
}

export function filterConversations(
  conversations,
  { searchQuery = "", filterMode = "all" } = {},
) {
  if (!Array.isArray(conversations)) return [];
  const q = searchQuery.trim().toLowerCase();

  return conversations.filter((c) => {
    if (filterMode === "unread" && !(Number(c.unreadCount) > 0)) {
      return false;
    }
    if (!q) return true;

    const haystack = [
      c.otherParticipant?.displayName,
      c.otherParticipant?.email,
      c.otherParticipant?.name,
      c.otherParticipant?.full_name,
      c.candidateName,
      c.jobTitle,
      c.job?.title,
      c.lastMessagePreview,
      c.lastMessage?.content,
      c.lastMessage?.text,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  });
}

function formatSyncTime(date) {
  if (!date) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function MessagesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ? String(user.id) : null;
  const isEmployer = user?.role === "EMPLOYER";
  const basePath = isEmployer ? "/employer/messages" : "/pro/messages";
  const dashboardPath = isEmployer ? "/employer/dashboard" : "/pro/dashboard";

  const handleBackFromMessages = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      Number(window.history.state?.idx) > 0
    ) {
      navigate(-1);
      return;
    }
    navigate(dashboardPath, { replace: true });
  }, [navigate, dashboardPath]);

  const selectedId = searchParams.get("conversationId") ?? "";
  const candidateIdParam = searchParams.get("candidateId") ?? "";
  const jobIdParam = searchParams.get("jobId") ?? "";
  const candidateNameParam = searchParams.get("name") ?? "Healthcare Professional";

  const conversations = useMessagingStore((s) => s.conversations);
  const convLoading = useMessagingStore((s) => s.loading);
  const convError = useMessagingStore((s) => s.error);
  const lastSynced = useMessagingStore((s) => s.lastSynced);
  const syncFailed = useMessagingStore((s) => s.syncFailed);
  const fetchConversations = useMessagingStore((s) => s.fetchConversations);
  const markConversationReadLocally = useMessagingStore(
    (s) => s.markConversationReadLocally,
  );

  const convState = useMemo(
    () => ({
      conversations,
      loading: convLoading,
      error: convError,
    }),
    [conversations, convLoading, convError],
  );

  const [msgState, setMsgState] = useState({
    messages: [],
    loading: false,
    error: null,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  const msgReqRef = useRef(0);
  const pollingRef = useRef(false);
  const rateLimitedUntilRef = useRef(0);

  const noteRateLimitIf429 = useCallback((err) => {
    if (err?.response?.status === 429) {
      rateLimitedUntilRef.current = Date.now() + RATE_LIMIT_COOLDOWN_MS;
    }
  }, []);

  const handleBackgroundUnread = useCallback(
    (conv) => {
      if (selectedId && String(selectedId) === String(conv.id)) return;
      const senderName = conv.otherParticipant?.displayName || "New message";
      const snippet = conv.lastMessagePreview || "Sent you a message";
      toast.info(`New message from ${senderName}`, {
        id: `msg-${conv.id}-${conv.lastMessageAt || conv.unreadCount}`,
        description: conv.jobTitle ? `${conv.jobTitle} — ${snippet}` : snippet,
        action: {
          label: "View",
          onClick: () =>
            navigate(`${basePath}?conversationId=${encodeURIComponent(conv.id)}`),
        },
      });
    },
    [selectedId, basePath, navigate],
  );

  const loadConversations = useCallback(
    async (silent = false, force = false) => {
      if (!userId) return [];
      return fetchConversations({
        userId,
        silent,
        force,
        onNewUnread: silent ? handleBackgroundUnread : undefined,
      });
    },
    [userId, fetchConversations, handleBackgroundUnread],
  );

  const markConversationRead = useCallback(
    async (convId) => {
      if (!convId) return;
      try {
        await markAsRead(convId);
        markConversationReadLocally(convId);
      } catch {
        // Non-blocking
      }
    },
    [markConversationReadLocally],
  );

  const loadMessages = useCallback(
    async (convId, silent = false) => {
      if (!convId) {
        setMsgState({ messages: [], loading: false, error: null });
        return;
      }
      const reqId = ++msgReqRef.current;
      if (!silent) {
        setMsgState({ messages: [], loading: true, error: null });
      }

      try {
        const data = await getMessages(convId, { limit: 100 });
        if (msgReqRef.current !== reqId) return;
        const list = Array.isArray(data) ? data : [];
        setMsgState({ messages: list, loading: false, error: null });

        const hasUnreadIncoming = list.some((m) => !m.isOwn && !m.readAt);
        if (hasUnreadIncoming) {
          markConversationRead(convId);
        }
      } catch (err) {
        noteRateLimitIf429(err);
        if (msgReqRef.current !== reqId) return;
        if (!silent) {
          setMsgState({
            messages: [],
            loading: false,
            error: getErrorMessage(err) || "Could not load messages.",
          });
        }
      }
    },
    [markConversationRead, noteRateLimitIf429],
  );

  useEffect(() => {
    loadConversations(false);
  }, [loadConversations]);

  useEffect(() => {
    if (convState.loading || !candidateIdParam || selectedId) return;
    const existing = findExistingCandidateConversation(
      convState.conversations,
      { candidateId: candidateIdParam, jobId: jobIdParam },
    );
    if (existing) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("conversationId", existing.id);
          next.delete("candidateId");
          next.delete("jobId");
          next.delete("name");
          return next;
        },
        { replace: true },
      );
    }
  }, [
    convState.loading,
    convState.conversations,
    candidateIdParam,
    jobIdParam,
    selectedId,
    setSearchParams,
  ]);

  const selectedConversation = useMemo(
    () =>
      convState.conversations.find((c) => String(c.id) === String(selectedId)) ||
      null,
    [convState.conversations, selectedId],
  );

  const draftRecipient = useMemo(() => {
    if (selectedConversation || !isEmployer || !candidateIdParam) return null;
    return {
      candidateId: candidateIdParam,
      candidateName: candidateNameParam,
      jobId: jobIdParam || null,
    };
  }, [
    selectedConversation,
    isEmployer,
    candidateIdParam,
    candidateNameParam,
    jobIdParam,
  ]);

  useEffect(() => {
    if (!selectedId) {
      setMsgState({ messages: [], loading: false, error: null });
      return;
    }
    loadMessages(selectedId, false);
  }, [selectedId, loadMessages]);

  useEffect(() => {
    if (selectedConversation && Number(selectedConversation.unreadCount) > 0) {
      markConversationRead(selectedConversation.id);
    }
  }, [selectedConversation, markConversationRead]);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (pollingRef.current || Date.now() < rateLimitedUntilRef.current) return;

      pollingRef.current = true;
      try {
        await Promise.all([
          loadConversations(true),
          selectedId ? loadMessages(selectedId, true) : Promise.resolve(),
        ]);
      } finally {
        pollingRef.current = false;
      }
    }, MESSAGING_POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [loadConversations, loadMessages, selectedId]);

  const handleSelectConversation = useCallback(
    (convId) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("conversationId", convId);
        next.delete("candidateId");
        next.delete("jobId");
        next.delete("name");
        return next;
      });
    },
    [setSearchParams],
  );

  const handleMobileBack = useCallback(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("conversationId");
      next.delete("candidateId");
      next.delete("jobId");
      next.delete("name");
      return next;
    });
  }, [setSearchParams]);

  async function handleManualRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all([
        loadConversations(false, true),
        selectedId ? loadMessages(selectedId, false) : Promise.resolve(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSendMessage(messageText) {
    try {
      if (selectedConversation) {
        const sent = await sendMessage(selectedConversation.id, messageText);
        if (sent) {
          setMsgState((prev) => ({
            ...prev,
            messages: [...prev.messages, sent],
          }));
        }
        await loadConversations(true, true);
        return;
      }

      if (draftRecipient) {
        const created = await startConversation({
          candidateId: draftRecipient.candidateId,
          ...(draftRecipient.jobId ? { jobId: draftRecipient.jobId } : {}),
          message: messageText,
        });
        const newConvId = created?.conversation?.id;
        await loadConversations(true, true);
        if (newConvId) {
          setSearchParams(
            (prev) => {
              const next = new URLSearchParams(prev);
              next.set("conversationId", newConvId);
              next.delete("candidateId");
              next.delete("jobId");
              next.delete("name");
              return next;
            },
            { replace: true },
          );
        }
      }
    } catch (err) {
      throw new Error(getErrorMessage(err) || "Could not send message.");
    }
  }

  const totalUnread = useMemo(
    () =>
      convState.conversations.reduce(
        (sum, c) => sum + (Number(c.unreadCount) || 0),
        0,
      ),
    [convState.conversations],
  );

  const filteredConversations = useMemo(
    () =>
      filterConversations(convState.conversations, {
        searchQuery,
        filterMode,
      }),
    [convState.conversations, searchQuery, filterMode],
  );

  const hasActiveFilter = Boolean(searchQuery.trim()) || filterMode === "unread";
  const hasActiveThread = Boolean(selectedId || draftRecipient);

  const tabs = [
    { id: "all", label: "All", count: convState.conversations.length },
    { id: "unread", label: "Unread", count: totalUnread },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh min-h-[420px] w-full flex-col bg-[#F5F8FC]">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E7EFF7] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={handleBackFromMessages}
              aria-label="Back to workspace"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] px-3 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate text-sm font-extrabold text-[#142D4E] sm:text-base">
                Messages
              </h1>
              {totalUnread > 0 && (
                <span className="rounded-full bg-[#18A999] px-2 py-0.5 text-[11px] font-bold leading-none text-white tabular-nums">
                  {totalUnread > 99 ? "99+" : totalUnread}
                </span>
              )}
            </div>
          </div>


        </header>

        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="grid h-full min-h-0 overflow-hidden bg-white lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)]">
            {/* Inbox pane */}
            <aside
              aria-label="Inbox"
              className={`flex h-full min-h-0 flex-col border-[#E7EFF7] bg-white lg:flex lg:border-r ${hasActiveThread ? "hidden" : "flex"
                }`}
            >
              <div className="shrink-0 px-3 pb-0 pt-3">
                <div className="flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isEmployer
                          ? "Search candidates, jobs, messages"
                          : "Search employers, jobs, messages"
                      }
                      aria-label="Search conversations"
                      className="h-10 w-full rounded-xl border border-transparent bg-[#F1F6FA] pl-9 pr-9 text-sm text-[#142D4E] transition placeholder:text-slate-400 focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15 [&::-webkit-search-cancel-button]:hidden"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:text-[#142D4E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleManualRefresh}
                    disabled={refreshing}
                    aria-label="Refresh messages"
                    title={
                      lastSynced
                        ? `Last updated ${formatSyncTime(lastSynced)}`
                        : "Refresh"
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-[#F1F6FA] hover:text-[#142D4E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999] disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <div
                  role="tablist"
                  aria-label="Filter conversations"
                  className="mt-3 flex gap-5 border-b border-[#E7EFF7]"
                >
                  {tabs.map((tab) => {
                    const active = filterMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setFilterMode(tab.id)}
                        className={`relative -mb-px pb-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999] focus-visible:ring-offset-2 ${active
                          ? "text-[#142D4E]"
                          : "text-slate-500 hover:text-[#142D4E]"
                          }`}
                      >
                        {tab.label}
                        <span
                          className={`ml-1.5 text-xs font-medium tabular-nums ${active ? "text-[#0F766E]" : "text-slate-400"
                            }`}
                        >
                          {tab.count}
                        </span>
                        {active && (
                          <motion.span
                            layoutId="messagesInboxTabUnderline"
                            transition={{ type: "spring", stiffness: 500, damping: 40 }}
                            className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#18A999]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {syncFailed && (
                <div
                  role="status"
                  className="mx-4 mt-3 flex shrink-0 items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800"
                >
                  <span>Can't reach the server. Showing saved messages.</span>
                  <button
                    type="button"
                    onClick={handleManualRefresh}
                    className="font-semibold underline underline-offset-2 hover:text-amber-900"
                  >
                    Retry
                  </button>
                </div>
              )}

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <ConversationList
                  conversations={filteredConversations}
                  selectedId={selectedId}
                  onSelect={handleSelectConversation}
                  loading={convState.loading}
                  error={convState.error}
                  onRetry={() => loadConversations(false)}
                  hasActiveFilter={hasActiveFilter}
                  onClearFilters={() => {
                    setSearchQuery("");
                    setFilterMode("all");
                  }}
                />
              </div>
            </aside>

            {/* Thread pane */}
            <section
              aria-label="Conversation"
              className={`flex h-full min-h-0 min-w-0 flex-col bg-[#FBFDFE] lg:flex ${hasActiveThread ? "flex" : "hidden"
                }`}
            >
              {hasActiveThread ? (
                <ChatThread
                  conversation={selectedConversation}
                  draftRecipient={draftRecipient}
                  messages={msgState.messages}
                  loading={msgState.loading}
                  error={msgState.error}
                  onRetry={() => loadMessages(selectedId, false)}
                  onSendMessage={handleSendMessage}
                  onBack={handleMobileBack}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DDF5F0] text-[#0F766E]">
                    {convState.conversations.length === 0 && !convState.loading ? (
                      <Inbox className="h-6 w-6" aria-hidden="true" />
                    ) : (
                      <MessageSquare className="h-6 w-6" aria-hidden="true" />
                    )}
                  </div>
                  <h2 className="mt-4 text-base font-bold text-[#142D4E]">
                    {convState.conversations.length === 0 && !convState.loading
                      ? "No conversations yet"
                      : "Select a conversation"}
                  </h2>
                  <p className="mt-1 max-w-xs text-sm text-slate-500">
                    {convState.conversations.length === 0 && !convState.loading
                      ? isEmployer
                        ? "Message a candidate from their profile or application to start one."
                        : "When an employer contacts you, the conversation will appear here."
                      : "Pick a conversation from the list to read and reply."}
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}