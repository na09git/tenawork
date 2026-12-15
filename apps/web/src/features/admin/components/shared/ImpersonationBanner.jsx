import { Eye, LogOut, ShieldAlert } from "lucide-react";

export default function ImpersonationBanner({
  active = false,
  targetName = "",
  targetRole = "",
  expiresAt = null,
  onExit,
}) {
  if (!active) return null;

  const formattedExpiry = expiresAt
    ? new Date(expiresAt).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  return (
    <div
      role="region"
      aria-label="Active View As session banner"
      className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 border-b border-amber-300 bg-amber-100 px-4 py-2.5 text-xs text-amber-950 sm:px-6"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-200 px-2.5 py-0.5 font-extrabold text-amber-900">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          READ-ONLY VIEW AS
        </span>
        <p className="font-semibold">
          You are viewing as{" "}
          <span className="font-extrabold">{targetName || "Target User"}</span>
          {targetRole ? ` (${targetRole})` : ""}. Sensitive writes, payments, and messaging are blocked.
        </p>
        {formattedExpiry && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-900">
            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            Expires at {formattedExpiry}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={onExit}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#142D4E] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-950"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        Exit View As
      </button>
    </div>
  );
}
