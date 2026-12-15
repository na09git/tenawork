import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from "lucide-react";
import { getErrorMessage } from "@/services/apiClient.js";
import { confirmPasswordReset } from "@/services/authService.js";

const INPUT =
  "h-12 w-full rounded-lg border border-slate-300 bg-white pl-11 pr-3 text-sm text-[#243247] placeholder:text-slate-400 transition duration-200 hover:border-slate-400 focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15 disabled:bg-[#F5F8FC]";

export function getPasswordStrength(password = "") {
  return [
    password.length >= 8,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
}

export function validateResetPasswordFields({ password, confirm }) {
  if (!password || password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  if (password !== confirm) {
    return "Passwords do not match.";
  }
  return "";
}

export default function ResetPasswordPage() {
  const { token = "" } = useParams();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [tokenInvalid, setTokenInvalid] = useState(!String(token).trim());
  const [successMessage, setSuccessMessage] = useState("");

  const strength = getPasswordStrength(password);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting || tokenInvalid) return;

    const problem = validateResetPasswordFields({ password, confirm });
    if (problem) {
      setError(problem);
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const result = await confirmPasswordReset(token.trim(), {
        password,
        passwordConfirm: confirm,
      });
      setSuccessMessage(
        result?.message ||
          "Password reset successful. You can now sign in with your new password.",
      );
    } catch (err) {
      const status = err?.response?.status;
      const msg = getErrorMessage(err);
      if (
        status === 400 &&
        /invalid|expired|reset link|reset token/i.test(msg || "")
      ) {
        setTokenInvalid(true);
      } else {
        setError(msg || "Could not reset password. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="mb-4">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to sign in
        </Link>
      </div>

      {successMessage ? (
        <div role="status" className="space-y-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#DDF5F0] text-[#0F766E]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142D4E]">
              Password updated
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {successMessage}
            </p>
          </div>
          <p className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-3.5 text-xs leading-relaxed text-slate-500">
            For your security, any previously signed-in sessions have been logged out.
          </p>
          <Link
            to="/login"
            className="flex h-12 w-full items-center justify-center rounded-lg bg-[#0F766E] text-sm font-bold text-white transition hover:bg-[#142D4E]"
          >
            Sign in with new password
          </Link>
        </div>
      ) : tokenInvalid ? (
        <div role="alert" className="space-y-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142D4E]">
              Reset link invalid or expired
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              This password reset link may have expired or already been used. Request a new link to continue.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Link
              to="/forgot-password"
              className="flex h-11 flex-1 items-center justify-center rounded-lg bg-[#0F766E] text-xs font-bold text-white transition hover:bg-[#142D4E]"
            >
              Request new reset link
            </Link>
            <Link
              to="/login"
              className="flex h-11 flex-1 items-center justify-center rounded-lg border border-[#E7EFF7] bg-white text-xs font-bold text-[#142D4E] transition hover:border-[#18A999]"
            >
              Return to sign in
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="text-center">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142D4E]">
              Choose a new password
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Enter a strong new password of at least 8 characters.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="reset-password-new"
                className="mb-1.5 block text-sm font-semibold text-[#142D4E]"
              >
                New password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="reset-password-new"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  placeholder="At least 8 characters"
                  className={`${INPUT} !pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-2 text-slate-500 hover:text-[#142D4E]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-password-confirm"
                className="mb-1.5 block text-sm font-semibold text-[#142D4E]"
              >
                Confirm new password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="reset-password-confirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                  value={confirm}
                  onChange={(e) => {
                    setConfirm(e.target.value);
                    setError("");
                  }}
                  placeholder="Repeat password"
                  className={INPUT}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div aria-hidden="true" className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                      strength >= step
                        ? strength < 3
                          ? "bg-amber-400"
                          : "bg-[#18A999]"
                        : "bg-[#E7EFF7]"
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
              >
                {showPassword ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] text-sm font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[#142D4E] hover:shadow-lg active:translate-y-0 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transform-none"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Updating password..." : "Reset password"}
            </button>
          </form>
        </>
      )}
    </>
  );
}
