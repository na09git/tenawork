import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { formatConversationTime } from "./ConversationList.jsx";
import useMessagingNotifications from "../hooks/useMessagingNotifications.js";

function getInitials(name) {
  if (!name) return "TN";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function formatUnreadBadge(count) {
  const num = Number(count) || 0;
  if (num <= 0) return null;
  if (num > 99) return "99+";
  return String(num);
}

export default function TopbarMessageControls({
  messagesPath = "/pro/messages",
  isEmployer = false,
}) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const {
    conversations,
    totalUnread,
    loading,
    error,
    retry,
  } = useMessagingNotifications(messagesPath);

  useEffect(() => {
    setOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (!containerRef.current?.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const badgeText = formatUnreadBadge(totalUnread);
  const recentConversations = conversations.slice(0, 6);

  function openConversation(convId) {
    setOpen(false);
    navigate(`${messagesPath}?conversationId=${encodeURIComponent(convId)}`);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={
          totalUnread > 0 ? `Messages, ${totalUnread} unread` : "Messages"
        }
        className={`relative rounded-lg p-2 transition hover:bg-[#F5F8FC] ${open ? "bg-[#F5F8FC] text-[#0F766E]" : "text-[#142D4E]"
          }`}
      >
        <MessageSquare className="h-5 w-5" aria-hidden="true" />
        {badgeText && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#18A999] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Recent messages"
          className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E7EFF7] bg-white shadow-xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-[#E7EFF7] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-[#142D4E]">
                Messages
              </span>
              {totalUnread > 0 && (
                <span className="rounded-full bg-[#DDF5F0] px-2 py-0.5 text-[11px] font-bold text-[#0F6E64]">
                  {totalUnread} unread
                </span>
              )}
            </div>
            <Link
              to={messagesPath}
              onClick={() => setOpen(false)}
              className="text-xs font-bold text-[#0F766E] hover:underline"
            >
              Open inbox
            </Link>
          </div>

          <div className="max-h-80 divide-y divide-[#E7EFF7] overflow-y-auto">
            {loading && conversations.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">
                Loading conversations...
              </div>
            ) : error && conversations.length === 0 ? (
              <div className="px-4 py-6 text-center">
                <p className="text-xs text-red-600">{error}</p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-2 text-xs font-bold text-[#0F766E] hover:underline"
                >
                  Try again
                </button>
              </div>
            ) : recentConversations.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <MessageSquare
                  className="mx-auto h-6 w-6 text-slate-300"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-bold text-[#142D4E]">
                  No conversations yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {isEmployer
                    ? "Message a candidate from their profile to start."
                    : "Messages from healthcare employers will appear here."}
                </p>
              </div>
            ) : (
              recentConversations.map((conv) => {
                const unread = Number(conv.unreadCount) || 0;
                const senderName =
                  conv.otherParticipant?.displayName || "Conversation";
                const timeLabel = formatConversationTime(
                  conv.lastMessageAt || conv.createdAt,
                );

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => openConversation(conv.id)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-[#F5F8FC] ${unread > 0 ? "bg-[#DDF5F0]/25" : "bg-white"
                      }`}
                  >
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#18A999]/25 bg-[#DDF5F0]/70 text-xs font-extrabold text-[#0F6E64]">
                      {getInitials(senderName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`truncate text-sm ${unread > 0
                              ? "font-extrabold text-[#142D4E]"
                              : "font-bold text-[#142D4E]"
                            }`}
                        >
                          {senderName}
                        </span>
                        {timeLabel && (
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {timeLabel}
                          </span>
                        )}
                      </div>
                      {conv.jobTitle && (
                        <p className="truncate text-[11px] font-semibold text-[#0F766E]">
                          {conv.jobTitle}
                        </p>
                      )}
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs ${unread > 0
                              ? "font-semibold text-[#243247]"
                              : "text-slate-500"
                            }`}
                        >
                          {conv.lastMessagePreview || "No messages yet"}
                        </p>
                        {unread > 0 && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#18A999]" />
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-[#E7EFF7] bg-[#FBFDFE] px-4 py-2.5 text-center">
            <Link
              to={messagesPath}
              onClick={() => setOpen(false)}
              className="text-xs font-bold text-[#142D4E] hover:text-[#0F766E]"
            >
              See all messages
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}