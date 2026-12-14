import { MessageSquare } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";

function getInitials(name) {
  if (!name) return "TN";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function formatConversationTime(dateValue) {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function ConversationList({
  conversations,
  selectedId,
  onSelect,
  loading,
  error,
  onRetry,
  hasActiveFilter = false,
  onClearFilters,
}) {
  if (loading) {
    return (
      <div className="p-4">
        <LoadingSkeleton count={3} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <ErrorBanner message={error} onRetry={onRetry} />
      </div>
    );
  }

  if (!Array.isArray(conversations) || conversations.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-4">
        <EmptyState
          title={hasActiveFilter ? "No matching conversations" : "No conversations yet"}
          message={
            hasActiveFilter
              ? "Try a different name, job title, or message keyword."
              : "Messages with employers or matched candidates will appear here."
          }
          action={
            hasActiveFilter && typeof onClearFilters === "function" ? (
              <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] px-3.5 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E]"
              >
                Clear search
              </button>
            ) : null
          }
        />
      </div>
    );
  }

  return (
    <ul
      aria-label="Conversations"
      className="divide-y divide-[#E7EFF7]"
    >
      {conversations.map((conv) => {
        const isSelected = String(conv.id) === String(selectedId);
        const unread = Number(conv.unreadCount) || 0;
        const name = conv.otherParticipant?.displayName || "Conversation";
        const timeLabel = formatConversationTime(
          conv.lastMessageAt || conv.createdAt,
        );

        return (
          <li key={conv.id}>
            <button
              type="button"
              onClick={() => onSelect(conv.id)}
              aria-pressed={isSelected}
              className={`group flex w-full items-start gap-3 border-l-4 px-3.5 py-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#18A999] ${
                isSelected
                  ? "border-l-[#18A999] bg-[#DDF5F0]/35"
                  : "border-l-transparent bg-white hover:bg-[#F5F8FC]"
              }`}
            >
              <div
                aria-hidden="true"
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold transition-colors ${
                  isSelected
                    ? "border-[#18A999]/40 bg-[#DDF5F0] text-[#0F6E64]"
                    : "border-[#18A999]/25 bg-[#DDF5F0]/60 text-[#0F6E64] group-hover:bg-[#DDF5F0]"
                }`}
              >
                {getInitials(name)}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {unread > 0 && (
                      <span
                        aria-label={`${unread} unread`}
                        className="h-2 w-2 shrink-0 rounded-full bg-[#18A999]"
                      />
                    )}
                    <p
                      className={`truncate text-sm ${
                        unread > 0
                          ? "font-extrabold text-[#142D4E]"
                          : "font-bold text-[#142D4E]"
                      }`}
                    >
                      {name}
                    </p>
                  </div>

                  {timeLabel && (
                    <span className="shrink-0 text-[11px] font-medium text-slate-400">
                      {timeLabel}
                    </span>
                  )}
                </div>

                {conv.jobTitle && (
                  <p className="mt-0.5 truncate text-xs font-semibold text-[#0F766E]">
                    {conv.jobTitle}
                  </p>
                )}

                <div className="mt-1 flex items-center justify-between gap-2">
                  <p
                    className={`truncate text-xs ${
                      unread > 0
                        ? "font-semibold text-[#243247]"
                        : "text-slate-500"
                    }`}
                  >
                    {conv.lastMessagePreview || (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <MessageSquare className="h-3 w-3" aria-hidden="true" />
                        No messages yet
                      </span>
                    )}
                  </p>

                  {unread > 0 && (
                    <span className="shrink-0 rounded-full bg-[#18A999] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {unread}
                    </span>
                  )}
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
