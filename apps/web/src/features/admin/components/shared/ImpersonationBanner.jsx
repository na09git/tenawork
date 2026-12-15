import { useEffect, useState } from "react";
import { Clock, Eye, LogOut } from "lucide-react";

export function formatRemainingTime(expiresAt, nowMs = Date.now()) {
  if (!expiresAt) return null;
  const diffSec = Math.max(
    0,
    Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000),
  );
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export default function ImpersonationBanner({
  active = false,
  targetName = "",
  targetRole = "",
  expiresAt = null,
  onExit,
  onExpire,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!active || !expiresAt) return undefined;
    const expireMs = new Date(expiresAt).getTime();
    if (Number.isNaN(expireMs)) return undefined;

    if (Date.now() >= expireMs) {
      onExpire?.();
      return undefined;
    }

    const timer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= expireMs) {
        clearInterval(timer);
        onExpire?.();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [active, expiresAt, onExpire]);

  if (!active) return null;

  const countdown = formatRemainingTime(expiresAt, nowMs);

  return (
    <div
      role="region"
      aria-label="Active Support Preview session banner"
      className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-100 px-4 py-2.5 text-xs text-amber-950 shadow-sm sm:px-5"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-200 px-2.5 py-0.5 font-extrabold text-amber-900">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          READ-ONLY SUPPORT PREVIEW
        </span>
        <p className="font-semibold">
          You are viewing as{" "}
          <span className="font-extrabold">{targetName || "Target User"}</span>
          {targetRole ? ` (${targetRole})` : ""}. Private messages, credentials, and mutations are disabled.
        </p>
        {countdown && (
          <span className="inline-flex items-center gap-1 rounded-md bg-white/70 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-950">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {countdown} remaining
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={onExit}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#142D4E] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-950"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        Exit Support Preview
      </button>
    </div>
  );
}
