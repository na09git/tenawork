import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";

const CONSENT_KEY = "tenawork_cookie_consent";

function ShieldCookieIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <circle cx="10" cy="10" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="11.5" cy="14.5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(true);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) {
        const timer = setTimeout(() => setIsVisible(true), 600);
        return () => clearTimeout(timer);
      }
    } catch {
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
        })
      );
    } catch {
      // Ignore storage errors
    }

    if (choice === "all") {
      window.dispatchEvent(new Event("cookie-consent-accepted"));
    }

    // AnimatePresence automatically handles the exit animation before unmounting
    setIsVisible(false);
  };

  return (
    // Automatically respects the user's OS "Reduce Motion" accessibility setting
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {isVisible && (
          <motion.aside
            key="tenawork-cookie-banner"
            role="dialog"
            aria-live="polite"
            aria-label="Cookie preferences"
            layout
            initial={{ opacity: 0, y: 28, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: 16,
              scale: 0.97,
              transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] },
            }}
            transition={{
              type: "spring",
              stiffness: 380,
              damping: 30,
              mass: 0.85,
            }}
            className="fixed bottom-4 left-4 right-4 z-50 sm:bottom-6 sm:left-auto sm:right-6 sm:w-full sm:max-w-[420px]"
          >
            <motion.div
              layout
              className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-[0_24px_60px_-15px_rgba(21,44,78,0.28),0_0_1px_1px_rgba(21,44,78,0.05)] backdrop-blur-xl"
            >
              {/* Subtle ambient teal glow */}
              <motion.div
                aria-hidden="true"
                animate={{
                  scale: [1, 1.12, 1],
                  opacity: [0.65, 1, 0.65],
                }}
                transition={{
                  duration: 6,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-[#18A999]/15 blur-2xl"
              />

              {/* Header */}
              <motion.div layout="position" className="relative flex items-start gap-3.5">
                <motion.div
                  initial={{ rotate: -10, scale: 0.85 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{
                    type: "spring",
                    stiffness: 420,
                    damping: 22,
                    delay: 0.1,
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#18A999]/15 to-[#152C4E]/10 text-[#152C4E] ring-1 ring-inset ring-[#18A999]/25"
                >
                  <ShieldCookieIcon />
                </motion.div>

                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[15px] font-semibold tracking-tight text-[#152C4E]">
                      We value your privacy
                    </h2>
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      GDPR Ready
                    </span>
                  </div>

                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                    TenaWork uses essential cookies for secure sign-in and
                    optional analytics to improve your experience. Read our{" "}
                    <Link
                      to="/privacy"
                      className="font-medium text-[#118a7c] underline decoration-[#18A999]/40 underline-offset-2 transition-colors hover:text-[#152C4E] hover:decoration-[#152C4E]"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </div>
              </motion.div>

              {/* Expandable Preferences Accordion */}
              <AnimatePresence initial={false}>
                {showPreferences && (
                  <motion.div
                    key="preferences-drawer"
                    initial={{ opacity: 0, height: 0, marginTop: 0 }}
                    animate={{
                      opacity: 1,
                      height: "auto",
                      marginTop: 16,
                      transition: {
                        height: { type: "spring", stiffness: 360, damping: 32 },
                        opacity: { duration: 0.2, delay: 0.05 },
                      },
                    }}
                    exit={{
                      opacity: 0,
                      height: 0,
                      marginTop: 0,
                      transition: {
                        height: { duration: 0.22, ease: [0.32, 0.72, 0, 1] },
                        opacity: { duration: 0.14 },
                      },
                    }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-[12.5px]">
                      {/* Strictly Necessary */}
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#152C4E]">
                            Strictly Necessary
                          </p>
                          <p className="text-[11.5px] text-slate-500">
                            Authentication, security & session state
                          </p>
                        </div>
                        <span className="rounded-md bg-[#152C4E]/10 px-2 py-0.5 text-[11px] font-medium text-[#152C4E]">
                          Always on
                        </span>
                      </div>

                      <div className="h-px bg-slate-200/70" />

                      {/* Analytics Spring Toggle */}
                      <label className="flex cursor-pointer items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#152C4E]">
                            Performance & Analytics
                          </p>
                          <p className="text-[11.5px] text-slate-500">
                            Helps us measure usage and improve features
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={analyticsEnabled}
                          onClick={() => setAnalyticsEnabled((prev) => !prev)}
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999] focus-visible:ring-offset-2 ${analyticsEnabled
                              ? "justify-end bg-[#18A999]"
                              : "justify-start bg-slate-300"
                            }`}
                        >
                          <motion.span
                            layout
                            transition={{
                              type: "spring",
                              stiffness: 550,
                              damping: 32,
                            }}
                            className="inline-block h-4 w-4 rounded-full bg-white shadow-sm"
                          />
                        </button>
                      </label>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Action Footer */}
              <motion.div
                layout="position"
                className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setShowPreferences((prev) => !prev)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[12.5px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#152C4E] sm:justify-start"
                >
                  <span>{showPreferences ? "Hide options" : "Customize"}</span>
                  <motion.svg
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    animate={{ rotate: showPreferences ? 180 : 0 }}
                    transition={{ type: "spring", stiffness: 400, damping: 28 }}
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                      clipRule="evenodd"
                    />
                  </motion.svg>
                </motion.button>

                <div className="flex items-center gap-2">
                  <AnimatePresence mode="wait" initial={false}>
                    {showPreferences ? (
                      <motion.button
                        key="save-btn"
                        type="button"
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.94 }}
                        transition={{ duration: 0.15 }}
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() =>
                          handleChoice(analyticsEnabled ? "all" : "essential")
                        }
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-xl bg-[#152C4E] px-4 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1e3d6b] sm:flex-initial"
                      >
                        Save preferences
                      </motion.button>
                    ) : (
                      <motion.div
                        key="default-btns"
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.94 }}
                        transition={{ duration: 0.15 }}
                        className="flex flex-1 items-center gap-2 sm:flex-initial"
                      >
                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => handleChoice("essential")}
                          className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 sm:flex-initial"
                        >
                          Essential only
                        </motion.button>
                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => handleChoice("all")}
                          className="inline-flex h-9 flex-1 items-center justify-center rounded-xl bg-gradient-to-r from-[#18A999] to-[#149385] px-4 text-[13px] font-semibold text-white shadow-md shadow-[#18A999]/25 transition-all hover:brightness-105 sm:flex-initial"
                        >
                          Accept all
                        </motion.button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            </motion.div>
          </motion.aside>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
