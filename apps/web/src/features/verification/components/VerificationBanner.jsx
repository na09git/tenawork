import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Loader2,
  MailCheck,
  ShieldAlert,
} from "lucide-react";
import { getErrorMessage } from "@/services/apiClient.js";
import {
  sendVerificationOtp,
  verifyEmailOtp,
} from "@/services/verificationService.js";
import { useAuthStore } from "@/store/useAuthStore.js";
import useVerificationStatus from "../hooks/useVerificationStatus.js";

export default function VerificationBanner({ role: propRole }) {
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const { statusData, loading, refresh } = useVerificationStatus();

  const [otpCode, setOtpCode] = useState("");
  const [sendingCode, setSendingCode] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const role = propRole || user?.role;
  const isEmployer = role === "EMPLOYER";
  const verificationPath = isEmployer
    ? "/employer/verification"
    : "/pro/verification";

  const isEmailVerified = Boolean(
    statusData?.is_email_verified ?? user?.is_email_verified,
  );
  const verificationStatus = statusData?.verification_status || "unverified";
  const rejectionNotes = statusData?.verification_notes;

  if (loading && !statusData) return null;

  async function handleSendOtp() {
    if (sendingCode) return;
    setSendingCode(true);
    setFeedback({ type: "", message: "" });
    try {
      const res = await sendVerificationOtp();
      if (res?.alreadyVerified || res?.is_email_verified) {
        updateUser({ is_email_verified: true });
        await refresh();
        setFeedback({
          type: "success",
          message: "Your email is already verified.",
        });
      } else {
        setCodeSent(true);
        setFeedback({
          type: "success",
          message:
            "6-digit code sent. Check your inbox (or API server console in dev mode).",
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message: getErrorMessage(err) || "Could not send verification code.",
      });
    } finally {
      setSendingCode(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    if (verifying) return;
    const cleaned = otpCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setFeedback({
        type: "error",
        message: "Please enter the 6-digit numeric verification code.",
      });
      return;
    }

    setVerifying(true);
    setFeedback({ type: "", message: "" });
    try {
      await verifyEmailOtp(cleaned);
      updateUser({ is_email_verified: true });
      setOtpCode("");
      await refresh();
      setFeedback({ type: "success", message: "Email verified!" });
    } catch (err) {
      setFeedback({
        type: "error",
        message: getErrorMessage(err) || "Invalid or expired verification code.",
      });
    } finally {
      setVerifying(false);
    }
  }

  if (isEmailVerified && verificationStatus === "verified") {
    return null;
  }

  return (
    <div className="space-y-3">
      {!isEmailVerified && (
        <section
          aria-label="Email verification required"
          className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 shadow-sm sm:p-5"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <MailCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#142D4E]">
                  Verify your email address
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                  Confirm <span className="font-semibold">{user?.email}</span>{" "}
                  with a 6-digit code to secure your account and unlock
                  notifications.
                </p>
                {feedback.message && (
                  <p
                    role={feedback.type === "error" ? "alert" : "status"}
                    className={`mt-1.5 text-xs font-semibold ${
                      feedback.type === "error"
                        ? "text-red-700"
                        : "text-[#0F766E]"
                    }`}
                  >
                    {feedback.message}
                  </p>
                )}
              </div>
            </div>

            <form
              onSubmit={handleVerifyOtp}
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={sendingCode}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E] disabled:opacity-60"
              >
                {sendingCode && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                {codeSent ? "Resend Code" : "Send Code"}
              </button>

              <label htmlFor="banner-email-otp" className="sr-only">
                6-digit verification code
              </label>
              <input
                id="banner-email-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                placeholder="6-digit code"
                className="h-10 w-32 rounded-xl border border-amber-300 bg-white px-3 text-center text-sm font-bold tracking-widest text-[#142D4E] placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#18A999] focus:outline-none focus:ring-2 focus:ring-[#18A999]/20"
              />

              <button
                type="submit"
                disabled={verifying}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#142D4E] px-4 text-xs font-bold text-white transition hover:bg-[#0F766E] disabled:opacity-60"
              >
                {verifying && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                Verify
              </button>
            </form>
          </div>
        </section>
      )}

      {verificationStatus === "rejected" && (
        <section
          role="alert"
          aria-label="Credential verification rejected"
          className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-red-900">
                Verification rejected — action required
              </h2>
              <p className="mt-1 text-xs font-medium text-red-800 sm:text-sm">
                <span className="font-bold">Reason: </span>
                {rejectionNotes
                  ? rejectionNotes
                  : "Your submitted verification documents could not be approved. Please upload clearer copies."}
              </p>
              <p className="mt-0.5 text-xs text-red-700">
                Please fix the issue above and re-upload your documents to submit again.
              </p>
            </div>
          </div>
          <Link
            to={verificationPath}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-red-700 px-4 text-xs font-bold text-white transition hover:bg-red-800"
          >
            Re-upload Documents
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      )}

      {verificationStatus === "pending" && (
        <section
          aria-label="Credential review in progress"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#18A999]/30 bg-[#DDF5F0]/55 px-4 py-3.5 shadow-sm sm:px-5"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#0F766E]">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#142D4E]">
                Credential review in progress
              </p>
              <p className="text-xs text-[#0F6E64]">
                Our compliance team is reviewing your documents (usually within 24 hours).
              </p>
            </div>
          </div>
          <Link
            to={verificationPath}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] hover:underline"
          >
            View status
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      )}

      {verificationStatus === "unverified" && (
        <section
          aria-label="Credential verification prompt"
          className="flex flex-col gap-3 rounded-2xl border border-[#E7EFF7] bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DDF5F0] text-[#0F766E]">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#142D4E]">
                {isEmployer
                  ? "Verify your healthcare facility to earn a Verified badge"
                  : "Verify your clinical license to stand out"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                {isEmployer
                  ? "Upload your Regional Health Bureau / EFDA facility license and TIN so candidates know your jobs are Verified ✓."
                  : "Upload your EFDA / Regional Health Bureau practicing license to earn a Verified ✓ badge on employer matches."}
              </p>
            </div>
          </div>

          <Link
            to={verificationPath}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#18A999] px-4 text-xs font-bold text-white transition hover:bg-[#0F8F82]"
          >
            Verify now
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      )}
    </div>
  );
}
