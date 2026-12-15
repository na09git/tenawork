import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
} from "lucide-react";
import { getErrorMessage } from "@/services/apiClient.js";
import { requestPasswordReset } from "@/services/authService.js";
import { getSafeInternalPath } from "@/utils/safeRedirect.js";

const INPUT =
  "h-12 w-full rounded-lg border border-slate-300 bg-white pl-11 pr-3 text-sm text-[#243247] placeholder:text-slate-400 transition duration-200 hover:border-slate-400 focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15 disabled:bg-[#F5F8FC]";

export default function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedMessage, setSubmittedMessage] = useState("");

  const safeNext = getSafeInternalPath(params.get("next"), "");
  const loginTo = safeNext
    ? `/login?next=${encodeURIComponent(safeNext)}`
    : "/login";

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    const trimmed = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const result = await requestPasswordReset(trimmed);
      setSubmittedMessage(
        result?.message ||
          "If an account exists for that email, password reset instructions have been sent.",
      );
    } catch (err) {
      setError(
        getErrorMessage(err) || "Could not submit your request. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="mb-4">
        <Link
          to={loginTo}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to sign in
        </Link>
      </div>

      {submittedMessage ? (
        <div role="status" className="space-y-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#DDF5F0] text-[#0F766E]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142D4E]">
              Check your inbox
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {submittedMessage}
            </p>
          </div>
          <p className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-3.5 text-xs leading-relaxed text-slate-500">
            Didn&apos;t see an email? Check your spam folder, wait a few minutes, or try another address.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                setSubmittedMessage("");
                setError("");
              }}
              className="flex h-11 flex-1 items-center justify-center rounded-lg border border-[#E7EFF7] bg-white text-xs font-bold text-[#142D4E] transition hover:border-[#18A999]"
            >
              Try another email
            </button>
            <Link
              to={loginTo}
              className="flex h-11 flex-1 items-center justify-center rounded-lg bg-[#0F766E] text-xs font-bold text-white transition hover:bg-[#142D4E]"
            >
              Return to sign in
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="text-center">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142D4E]">
              Reset your password
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Enter your account email and we&apos;ll send password reset instructions if it&apos;s registered.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="forgot-password-email"
                className="mb-1.5 block text-sm font-semibold text-[#142D4E]"
              >
                Email address
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="forgot-password-email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={submitting}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  placeholder="doctor@hospital.com"
                  className={INPUT}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] text-sm font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[#142D4E] hover:shadow-lg active:translate-y-0 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transform-none"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Sending request..." : "Send reset instructions"}
            </button>
          </form>

          <p className="mt-6 border-t border-[#E7EFF7] pt-5 text-center text-xs text-slate-500">
            Still stuck?{" "}
            <Link to="/help" className="font-semibold text-[#0F766E] hover:underline">
              Visit Help &amp; FAQ
            </Link>
          </p>
        </>
      )}
    </>
  );
}
