import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Mail, MessageSquare, Search, Send, X } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";

export const MAX_MESSAGE_LENGTH = 2000;

function getInitials(name) {
  if (!name) return "TN";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatBubbleTime(dateValue) {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ChatThread({
  conversation = null,
  draftRecipient = null,
  messages = [],
  loading = false,
  error = null,
  onRetry,
  onSendMessage,
  onBack,
}) {
  const [text, setText] = useState("");
  const [sendError, setSendError] = useState(null);
  const [sending, setSending] = useState(false);
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearchQuery, setThreadSearchQuery] = useState("");
  const sendingRef = useRef(false);
  const endRef = useRef(null);

  const activeTargetKey = conversation?.id || draftRecipient?.candidateId || "";

  // Clear send errors and thread search when switching threads
  useEffect(() => {
    setSendError(null);
    setThreadSearchOpen(false);
    setThreadSearchQuery("");
  }, [activeTargetKey]);

  const visibleMessages = useMemo(() => {
    const q = threadSearchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((msg) => {
      const haystack = [msg.body, msg.senderName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [messages, threadSearchQuery]);

  useEffect(() => {
    if (endRef.current && typeof endRef.current.scrollIntoView === "function") {
      endRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, activeTargetKey]);

  if (!conversation && !draftRecipient) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <EmptyState
          title="Select a conversation"
          message="Choose a conversation from the list to read and reply to messages."
        />
      </div>
    );
  }

  const headerName =
    conversation?.otherParticipant?.displayName ||
    draftRecipient?.candidateName ||
    "Conversation";
  const headerJobTitle = conversation?.jobTitle || null;
  const headerEmail = conversation?.otherParticipant?.email || null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (sending || sendingRef.current) return;

    const trimmed = text.trim();
    if (!trimmed) {
      setSendError("Please enter a message before sending.");
      return;
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setSendError(
        `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
      );
      return;
    }

    sendingRef.current = true;
    setSending(true);
    setSendError(null);

    try {
      await onSendMessage(trimmed);
      // Clear only after sending succeeds so user keeps typed text on failure
      setText("");
    } catch (err) {
      setSendError(
        err?.message || "Could not send message. Your text was kept.",
      );
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Thread Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E7EFF7] bg-white px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          {typeof onBack === "function" && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to conversations"
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E7EFF7] px-2.5 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
          )}

          <div
            aria-hidden="true"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#18A999]/25 bg-[#DDF5F0]/70 text-xs font-extrabold text-[#0F6E64] sm:flex"
          >
            {getInitials(headerName)}
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold text-[#142D4E]">
              {headerName}
            </h2>
            {headerJobTitle && (
              <p className="truncate text-xs font-semibold text-[#0F766E]">
                {headerJobTitle}
              </p>
            )}
            {draftRecipient && !conversation && (
              <p className="truncate text-xs text-slate-500">
                New conversation
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {headerEmail && (
            <p className="inline-flex max-w-[220px] items-center gap-1.5 rounded-lg bg-[#F5F8FC] px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{headerEmail}</span>
            </p>
          )}

          {conversation && (
            <button
              type="button"
              onClick={() => {
                setThreadSearchOpen((open) => {
                  const next = !open;
                  if (!next) setThreadSearchQuery("");
                  return next;
                });
              }}
              aria-expanded={threadSearchOpen}
              aria-label="Search messages in conversation"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
                threadSearchOpen || threadSearchQuery
                  ? "border-[#18A999] bg-[#DDF5F0]/60 text-[#0F766E]"
                  : "border-[#E7EFF7] bg-white text-slate-600 hover:border-[#18A999] hover:text-[#142D4E]"
              }`}
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Find</span>
            </button>
          )}
        </div>
      </header>

      {threadSearchOpen && (
        <div className="flex shrink-0 items-center gap-2 border-b border-[#E7EFF7] bg-[#F5F8FC] px-4 py-2 sm:px-5">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={threadSearchQuery}
              onChange={(e) => setThreadSearchQuery(e.target.value)}
              placeholder="Search messages in this thread..."
              aria-label="Search messages in this thread"
              className="h-8 w-full rounded-lg border border-[#E7EFF7] bg-white pl-8 pr-8 text-xs text-[#142D4E] placeholder:text-slate-400 focus:border-[#18A999] focus:outline-none focus:ring-2 focus:ring-[#18A999]/20"
            />
            {threadSearchQuery && (
              <button
                type="button"
                onClick={() => setThreadSearchQuery("")}
                aria-label="Clear message search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-[#142D4E]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {threadSearchQuery.trim() && (
            <span className="shrink-0 text-[11px] font-semibold text-slate-500">
              {visibleMessages.length} {visibleMessages.length === 1 ? "match" : "matches"}
            </span>
          )}
        </div>
      )}

      {/* Messages Body */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#F5F8FC]/60 p-4 sm:p-5">
        {loading ? (
          <LoadingSkeleton count={2} />
        ) : error ? (
          <ErrorBanner message={error} onRetry={onRetry} />
        ) : !conversation && draftRecipient ? (
          <div className="flex h-full items-center justify-center">
            <div className="max-w-sm rounded-xl border border-dashed border-[#C9D8E8] bg-white p-6 text-center">
              <MessageSquare
                className="mx-auto h-6 w-6 text-[#18A999]"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-bold text-[#142D4E]">
                Start a conversation with {headerName}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Send your first message below to open this thread.
              </p>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <EmptyState
            title="No messages yet"
            message="Write a message below to continue the conversation."
          />
        ) : visibleMessages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState
              title="No matching messages"
              message={`No messages matched "${threadSearchQuery.trim()}".`}
              action={
                <button
                  type="button"
                  onClick={() => setThreadSearchQuery("")}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] px-3.5 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E]"
                >
                  Clear search
                </button>
              }
            />
          </div>
        ) : (
          <>
            {visibleMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.isOwn ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-sm sm:max-w-[75%] ${
                    msg.isOwn
                      ? "bg-[#142D4E] text-white"
                      : "border border-[#E7EFF7] bg-white text-[#243247]"
                  }`}
                >
                  <p className="whitespace-pre-line break-words leading-relaxed">
                    {msg.body}
                  </p>
                </div>
                <p className="mt-1 px-1 text-[11px] text-slate-400">
                  {!msg.isOwn && msg.senderName ? `${msg.senderName} · ` : ""}
                  {formatBubbleTime(msg.createdAt)}
                </p>
              </div>
            ))}
            <div ref={endRef} />
          </>
        )}
      </div>

      {/* Reply Box */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 space-y-2 border-t border-[#E7EFF7] bg-white p-3.5 sm:p-4"
      >
        {sendError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {sendError}
          </div>
        )}

        <label htmlFor="chat-reply-input" className="sr-only">
          Write a message
        </label>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <textarea
            id="chat-reply-input"
            rows={2}
            maxLength={MAX_MESSAGE_LENGTH}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (sendError) setSendError(null);
            }}
            onKeyDown={handleKeyDown}
            disabled={sending}
            placeholder={
              draftRecipient && !conversation
                ? `Write your opening message to ${headerName}...`
                : "Write a reply... (Press Enter to send, Shift+Enter for new line)"
            }
            className="min-h-[56px] w-full flex-1 resize-none rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] p-3 text-sm text-[#142D4E] transition focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
          />

          <button
            type="submit"
            disabled={sending}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#18A999] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#0F8F82] disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {sending ? "Sending..." : "Send"}
          </button>
        </div>

        <p className="text-right text-[11px] tabular-nums text-slate-400">
          {text.length}/{MAX_MESSAGE_LENGTH}
        </p>
      </form>
    </div>
  );
}
