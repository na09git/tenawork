import { useEffect, useState } from "react";
import { AlertCircle, Loader2, ShieldAlert, X } from "lucide-react";

export default function ReasonRequiredModal({
  open = false,
  title = "Confirm admin action",
  description = "Provide a clear reason for the permanent audit log before proceeding.",
  confirmLabel = "Confirm action",
  cancelLabel = "Cancel",
  confirmVariant = "primary",
  minLength = 5,
  maxLength = 1000,
  placeholder = "Describe why this action is being taken...",
  loading = false,
  serverError = null,
  onConfirm,
  onClose,
  children = null,
}) {
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (open) {
      setReason("");
      setLocalError("");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !loading) onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, loading, onClose]);

  if (!open) return null;

  const trimmed = reason.trim();
  const canSubmit = trimmed.length >= minLength && !loading;
  const activeError = localError || serverError;

  async function handleSubmit(e) {
    e.preventDefault();
    if (loading) return;
    if (trimmed.length < minLength) {
      setLocalError(`Please enter a reason of at least ${minLength} characters.`);
      return;
    }
    setLocalError("");
    await onConfirm?.(trimmed);
  }

  const confirmClass =
    confirmVariant === "danger"
      ? "bg-red-600 hover:bg-red-700 text-white"
      : "bg-[#142D4E] hover:bg-[#0F766E] text-white";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reason-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D4E]/45 p-4 backdrop-blur-[2px]"
      onClick={() => !loading && onClose?.()}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E7EFF7] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="reason-modal-title"
                className="text-base font-extrabold text-[#142D4E]"
              >
                {title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => onClose?.()}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#F5F8FC] hover:text-[#142D4E] disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {children && <div className="mt-4">{children}</div>}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {activeError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{activeError}</span>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="admin-action-reason"
                className="text-xs font-bold text-[#142D4E]"
              >
                Audit Reason <span className="text-red-600">*</span>
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {trimmed.length}/{maxLength}
              </span>
            </div>
            <textarea
              id="admin-action-reason"
              rows={3}
              maxLength={maxLength}
              disabled={loading}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setLocalError("");
              }}
              placeholder={placeholder}
              className="w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 p-3 text-sm text-[#142D4E] placeholder:text-slate-400 focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15 disabled:opacity-60"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E7EFF7] pt-4">
            <button
              type="button"
              disabled={loading}
              onClick={() => onClose?.()}
              className="h-10 rounded-xl border border-[#E7EFF7] bg-white px-4 text-xs font-bold text-[#142D4E] transition hover:bg-[#F5F8FC] disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={`inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${confirmClass}`}
            >
              {loading && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              {loading ? "Submitting..." : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
