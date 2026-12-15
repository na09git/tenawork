import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const CONSENT_KEY = "tenawork_cookie_consent";

function CookieIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 3a9 9 0 1 0 9 9 4 4 0 0 1-4-4 4 4 0 0 1-5-5Z" />
      <circle cx="8.5" cy="11" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="12" cy="15.5" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="12.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) {
        setIsVisible(true);
      }
    } catch {
      // Storage unavailable (private mode, blocked): still ask.
      setIsVisible(true);
    }
  }, []);

  const handleChoice = (choice) => {
    try {
      localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({
          status: choice, // "all" | "essential"
          updatedAt: new Date().toISOString(),
        }),
      );
    } catch {
      // Ignore storage errors; the banner still closes for this session.
    }
    setIsVisible(false);

    // Initialize analytics only when the user accepts all
    if (choice === "all") {
      window.dispatchEvent(new Event("cookie-consent-accepted"));
    }
  };

  if (!isVisible) return null;

  return (
    <>
      <style>{`
        @keyframes tw-consent-in {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .tw-consent-in { animation: tw-consent-in 420ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        @media (prefers-reduced-motion: reduce) {
          .tw-consent-in { animation: none; }
        }
      `}</style>

      <div
        role="dialog"
        aria-live="polite"
        aria-label="Cookie preferences"
        className="tw-consent-in fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl sm:inset-x-4 sm:bottom-5"
      >
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-[0_20px_50px_-12px_rgba(21,44,78,0.25),0_4px_12px_-4px_rgba(21,44,78,0.08)] backdrop-blur-md">
          {/* Brand accent */}
          <div
            className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#18A999] to-[#152C4E]"
            aria-hidden="true"
          />

          <div className="flex flex-col gap-4 p-4 pl-5 sm:flex-row sm:items-center sm:gap-6 sm:p-5 sm:pl-6">
            <div className="flex flex-1 items-start gap-3.5">
              <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#18A999]/10 text-[#18A999] ring-1 ring-inset ring-[#18A999]/20">
                <CookieIcon />
              </span>

              <div className="max-w-prose">
                <h2 className="text-[15px] font-semibold tracking-tight text-[#152C4E]">
                  Your privacy, your choice
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
                  We use essential cookies to keep you signed in securely, and
                  optional analytics cookies to improve TenaWork. You can change
                  your choice at any time. See our{" "}
                  <Link
                    to="/privacy"
                    className="font-medium text-[#0f8a7d] underline decoration-[#18A999]/40 underline-offset-2 transition-colors hover:text-[#0b6f65] hover:decoration-[#18A999] focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999]/50"
                  >
                    Privacy Policy
                  </Link>
                  .
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => handleChoice("essential")}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-[13px] font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#152C4E]/30 focus-visible:ring-offset-2"
              >
                Essential only
              </button>
              <button
                type="button"
                onClick={() => handleChoice("all")}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#18a999] px-5 text-[13px] font-semibold text-white shadow-sm shadow-[#152C4E]/20 transition-colors hover:bg-[#17dac3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999] focus-visible:ring-offset-2"
              >
                Accept all
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}