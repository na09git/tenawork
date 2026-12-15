import { useState } from "react";
import { ChevronDown, ChevronRight, Clock, ShieldAlert } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import DiffViewer from "@/features/admin/components/shared/DiffViewer.jsx";

function formatTimestamp(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getActionBadgeClass(action) {
  if (!action) return "bg-slate-100 text-slate-700";
  if (action.includes("denied") || action.includes("reject")) {
    return "bg-red-50 text-red-700 ring-1 ring-red-200";
  }
  if (action.includes("approve") || action.includes("publish")) {
    return "bg-[#DDF5F0] text-[#0F766E] ring-1 ring-[#18A999]/30";
  }
  return "bg-[#E8F0F7] text-[#142D4E]";
}

export default function AuditLogFeed({
  logs = [],
  loading = false,
  error = "",
  onRetry,
  emptyTitle = "No audit events",
  emptyMessage = "Admin actions and denied access attempts will appear here automatically.",
  showIp = false,
}) {
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  function toggleExpanded(id) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  if (loading) {
    return <LoadingSkeleton count={3} />;
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={onRetry} />;
  }

  if (!Array.isArray(logs) || logs.length === 0) {
    return <EmptyState title={emptyTitle} message={emptyMessage} />;
  }

  return (
    <ul className="divide-y divide-[#E7EFF7] rounded-xl border border-[#E7EFF7] bg-white">
      {logs.map((log) => {
        const isExpanded = expandedIds.has(log.id);
        const hasDiff = Boolean(log.before_value || log.after_value);
        const isDenied = String(log.action || "").includes("denied");

        return (
          <li key={log.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${getActionBadgeClass(
                      log.action
                    )}`}
                  >
                    {isDenied && <ShieldAlert className="h-3 w-3" aria-hidden="true" />}
                    {log.action}
                  </span>
                  <span className="text-xs font-semibold text-[#142D4E]">
                    {log.target_type}
                    {log.target_id ? (
                      <span className="ml-1 font-mono text-[11px] font-normal text-slate-500">
                        #{log.target_id}
                      </span>
                    ) : null}
                  </span>
                </div>

                <p className="text-xs text-slate-600">
                  Actor:{" "}
                  <span className="font-semibold text-[#142D4E]">
                    {log.actor_email || log.actor_id || "Unknown"}
                  </span>
                  {log.admin_role ? (
                    <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {log.admin_role}
                    </span>
                  ) : null}
                </p>

                {log.reason && (
                  <p className="rounded-lg bg-[#F5F8FC] px-3 py-1.5 text-xs text-slate-700">
                    <span className="font-semibold text-[#142D4E]">Reason: </span>
                    {log.reason}
                  </p>
                )}

                {showIp && (log.ip_address || log.session_id) && (
                  <p className="font-mono text-[11px] text-slate-400">
                    {log.ip_address ? `IP: ${log.ip_address}` : ""}
                    {log.ip_address && log.session_id ? " · " : ""}
                    {log.session_id ? `Session: ${log.session_id}` : ""}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-col items-end gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatTimestamp(log.created_at)}
                </span>

                {hasDiff && (
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpanded(log.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E7EFF7] px-2.5 py-1 text-xs font-semibold text-[#142D4E] transition hover:bg-[#F5F8FC]"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {isExpanded ? "Hide changes" : "View diff"}
                  </button>
                )}
              </div>
            </div>

            {isExpanded && hasDiff && (
              <div className="mt-3 border-t border-[#E7EFF7] pt-3">
                <DiffViewer before={log.before_value} after={log.after_value} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
