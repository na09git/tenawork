import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  Check,
  Sparkle,
  Trash2,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import { useAuthStore } from "@/store/useAuthStore";
import VerificationBanner from "@/features/verification/components/VerificationBanner.jsx";
import JobMatchCard from "../components/JobMatchCard";
import MatchBadge from "../components/MatchBadge";
import MatchRationaleBox from "../components/MatchRationaleBox";
import {
  APPLICATION_STATUS_STYLES,
  formatShortDate,
} from "../constants/applicationStatus";
import useApplications from "../hooks/useApplication";
import useEmployeeProfile from "../hooks/useEmployeeProfile";
import useJobMatches from "../hooks/useJobMatches";
import useSavedJobs from "../hooks/useSavedJobs";

/* -------------------------------------------------------------------------- */
/*  Profile completion logic (unchanged)                                      */
/* -------------------------------------------------------------------------- */

const SECTION_REQUIREMENTS = [
  {
    label: "Qualifications",
    fields: [
      "profession",
      "highest_qualification",
      "clinical_specialty",
      "years_experience",
      "professional_license",
    ],
  },
  {
    label: "Work & institutions",
    fields: [
      "work_type",
      "preferred_shifts",
      "institution_type",
      "work_mode",
    ],
  },
  {
    label: "Pay, location & languages",
    fields: ["salary_min", "location", "languages"],
  },
  {
    label: "Care priorities & bio",
    fields: ["health_priorities"],
  },
];

function isFilled(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "number") return !Number.isNaN(value);
  if (typeof value === "string") return value.trim().length > 0;
  return value !== null && value !== undefined;
}

function formatLabelList(labels) {
  if (labels.length === 0) return "";
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}, and ${labels[labels.length - 1]}`;
}

export function getCompletionSummary(profile) {
  const incompleteLabels = SECTION_REQUIREMENTS.filter(
    ({ fields }) => !profile || !fields.every((field) => isFilled(profile[field])),
  ).map(({ label }) => label);

  const completedCount = SECTION_REQUIREMENTS.length - incompleteLabels.length;
  const percent =
    profile?.profileCompletion !== undefined &&
      profile?.profileCompletion !== null
      ? Math.min(100, Math.max(0, Math.round(Number(profile.profileCompletion))))
      : Math.round((completedCount / SECTION_REQUIREMENTS.length) * 100);

  const message =
    incompleteLabels.length === 0
      ? "4 of 4 sections complete. Your preferences are ready for AI job matching."
      : `${completedCount} of 4 sections complete. Still needed: ${formatLabelList(incompleteLabels)}.`;

  return { percent, completedCount, incompleteLabels, message };
}

function formatSavedDate(dateValue) {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const diffDays = Math.round((startToday - startTarget) / 86400000);
  if (diffDays === 0) return "Saved today";
  if (diffDays === 1) return "Saved yesterday";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/* -------------------------------------------------------------------------- */
/*  Motion helpers                                                            */
/* -------------------------------------------------------------------------- */

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Smoothly counts from the previous value to `target`. */
function useCountUp(target, duration = 1400) {
  const [value, setValue] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setValue(target);
      fromRef.current = target;
      return undefined;
    }

    const from = fromRef.current;
    const start = performance.now();
    let frame;

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4); // easeOutQuart
      const next = from + (target - from) * eased;
      setValue(next);
      fromRef.current = next;
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

const MOTION_CSS = `
@keyframes pd-rise {
  from { opacity: 0; transform: translate3d(0, 18px, 0) scale(.985); }
  to   { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes pd-float-a {
  0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
  50%      { transform: translate3d(28px, -24px, 0) scale(1.08); }
}
@keyframes pd-float-b {
  0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
  50%      { transform: translate3d(-32px, 22px, 0) scale(1.1); }
}
@keyframes pd-shimmer {
  100% { transform: translateX(100%); }
}
@keyframes pd-pop {
  0%   { transform: scale(.4); opacity: 0; }
  70%  { transform: scale(1.15); opacity: 1; }
  100% { transform: scale(1); }
}
@keyframes pd-glow {
  0%, 100% { opacity: .55; }
  50%      { opacity: 1; }
}

.pd-rise {
  animation: pd-rise .8s cubic-bezier(.22, 1, .36, 1) both;
  animation-delay: calc(var(--d, 0) * 90ms);
}
.pd-orb-a { animation: pd-float-a 14s ease-in-out infinite; }
.pd-orb-b { animation: pd-float-b 18s ease-in-out infinite; }
.pd-pop   { animation: pd-pop .5s cubic-bezier(.34, 1.56, .64, 1) both; animation-delay: calc(var(--d, 0) * 120ms + 500ms); }
.pd-glow  { animation: pd-glow 3.2s ease-in-out infinite; }

.pd-shimmer { position: relative; overflow: hidden; }
.pd-shimmer::after {
  content: "";
  position: absolute; inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.65), transparent);
  animation: pd-shimmer 1.6s ease-in-out infinite;
}

.pd-grid {
  background-image: radial-gradient(rgba(255,255,255,.09) 1px, transparent 1px);
  background-size: 22px 22px;
  -webkit-mask-image: linear-gradient(to bottom left, #000 0%, transparent 70%);
          mask-image: linear-gradient(to bottom left, #000 0%, transparent 70%);
}

@media (prefers-reduced-motion: reduce) {
  .pd-rise, .pd-orb-a, .pd-orb-b, .pd-pop, .pd-glow { animation: none !important; }
  .pd-shimmer::after { animation: none !important; }
}
`;

/* -------------------------------------------------------------------------- */
/*  Small presentational pieces                                               */
/* -------------------------------------------------------------------------- */

const PRIMARY_BTN =
  "inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#0F766E] hover:shadow-lg hover:shadow-[#0F766E]/20 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999] focus-visible:ring-offset-2";

const CARD =
  "rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-[0_1px_2px_rgba(20,45,78,0.04),0_14px_30px_-18px_rgba(20,45,78,0.18)] sm:p-6";

function ProgressRing({ percent, size = 148, stroke = 11 }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const animated = useCountUp(percent);
  const offset = circumference * (1 - animated / 100);

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Profile completion ${percent} percent`}
    >
      <div className="pd-glow absolute inset-3 rounded-full bg-[#18A999]/25 blur-2xl" />
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="relative -rotate-90"
      >
        <defs>
          <linearGradient id="pd-ring" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5EEAD4" />
            <stop offset="100%" stopColor="#18A999" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#pd-ring)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-extrabold tabular-nums tracking-tight text-white">
          {Math.round(animated)}
          <span className="text-xl text-[#5EEAD4]">%</span>
        </span>
        <span className="mt-0.5 text-[11px] font-semibold text-slate-300">
          complete
        </span>
      </div>
    </div>
  );
}

function SectionChip({ label, done, index }) {
  return (
    <li
      style={{ "--d": index }}
      className={`pd-pop inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur transition-colors duration-500 ${done
        ? "border-[#18A999]/50 bg-[#18A999]/15 text-[#A7F3E6]"
        : "border-white/10 bg-white/5 text-slate-300"
        }`}
    >
      <span
        className={`flex h-4 w-4 items-center justify-center rounded-full ${done ? "bg-[#18A999] text-white" : "border border-white/25"
          }`}
      >
        {done && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
      </span>
      {label}
    </li>
  );
}

function SectionHeader({ id, icon: Icon, title, subtitle, to, linkLabel }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#E6F7F4] to-[#D3F0EA] text-[#0F766E] ring-1 ring-[#18A999]/15">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h2
            id={id}
            className="text-base font-extrabold leading-tight text-[#142D4E] sm:text-lg"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {to && (
        <Link
          to={to}
          className="group inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[#0F766E] transition-colors duration-300 hover:bg-[#E6F7F4] sm:text-sm"
        >
          {linkLabel || "View all"}
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

function CompanyAvatar({ name, muted }) {
  const letter = (name || "H").trim().charAt(0).toUpperCase();
  return (
    <span
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold transition-transform duration-300 group-hover:scale-105 ${muted
        ? "bg-slate-100 text-slate-400"
        : "bg-gradient-to-br from-[#142D4E] to-[#1F4B7A] text-white"
        }`}
    >
      {letter}
    </span>
  );
}

function HeroSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading profile completion"
      className="flex flex-col items-center gap-4 sm:flex-row"
    >
      <div className="pd-shimmer h-[148px] w-[148px] rounded-full bg-white/10" />
      <div className="w-full space-y-3 sm:w-48">
        <div className="pd-shimmer h-3 rounded bg-white/10" />
        <div className="pd-shimmer h-3 w-2/3 rounded bg-white/10" />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function ProDashboardPage() {
  const user = useAuthStore((s) => s.user);

  const {
    profile,
    loading: profileLoading,
    error: profileError,
    retry: retryProfile,
  } = useEmployeeProfile();

  const {
    matches,
    loading: matchesLoading,
    error: matchesError,
    retry: retryMatches,
  } = useJobMatches();

  const apps = useApplications();
  const savedJobsHook = useSavedJobs();

  const topMatches = [...matches]
    .sort((a, b) => (Number(b?.score) || 0) - (Number(a?.score) || 0))
    .slice(0, 3);

  const latestSavedJobs = savedJobsHook.savedJobs.slice(0, 2);
  const latestApplications = apps.applications.slice(0, 3);

  const isProfileIncomplete =
    typeof matchesError === "string" &&
    matchesError.toLowerCase().includes("complete your profile");

  /* ------------------------------ Hero progress ----------------------------- */

  function renderHeroProgress() {
    if (profileLoading) return <HeroSkeleton />;

    const { percent, message, incompleteLabels } = getCompletionSummary(profile);

    return (
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-6">
        <ProgressRing percent={percent} />
        <div className="w-full max-w-xs">
          <ul
            aria-label="Profile sections"
            className="flex flex-wrap justify-center gap-2 sm:justify-start"
          >
            {SECTION_REQUIREMENTS.map(({ label }, i) => (
              <SectionChip
                key={label}
                label={label}
                index={i}
                done={!incompleteLabels.includes(label)}
              />
            ))}
          </ul>
          <p className="mt-3 text-center text-xs leading-relaxed text-slate-300 sm:text-left">
            {message}
          </p>
        </div>
      </div>
    );
  }

  /* --------------------------------- Matches -------------------------------- */

  function renderMatches() {
    if (matchesLoading) {
      return (
        <div className="grid gap-4 lg:grid-cols-3">
          <LoadingSkeleton count={1} />
          <LoadingSkeleton count={1} />
          <LoadingSkeleton count={1} />
        </div>
      );
    }

    if (isProfileIncomplete) {
      return (
        <EmptyState
          title="Complete your profile first"
          message="Complete your preferences to get personalized AI job recommendations."
          action={
            <Link to="/pro/preferences" className={PRIMARY_BTN}>
              Update preferences
            </Link>
          }
        />
      );
    }

    if (matchesError) {
      return <ErrorBanner message={matchesError} onRetry={retryMatches} />;
    }

    if (topMatches.length === 0) {
      return (
        <EmptyState
          title="No matches yet"
          message="Complete your preferences or broaden your search to see more results."
          action={
            <Link to="/pro/preferences" className={PRIMARY_BTN}>
              Update preferences
            </Link>
          }
        />
      );
    }

    return (
      <div className="grid gap-4 lg:grid-cols-3">
        {topMatches.map((job, i) => {
          const jobId = job.id ?? job.job_id;
          return (
            <div
              key={jobId}
              style={{ "--d": 4 + i }}
              className="pd-rise h-full transition-transform duration-500 ease-out hover:-translate-y-1 [&>*]:h-full"
            >
              <JobMatchCard
                job={job}
                linkState={{ from: "/pro/dashboard" }}
                isSaved={savedJobsHook.isSaved(jobId)}
                onToggleSave={savedJobsHook.toggleSave}
                bookmarkDisabled={
                  !savedJobsHook.canToggle ||
                  Boolean(savedJobsHook.pendingIds[String(jobId)])
                }
                badge={<MatchBadge score={job.score} />}
                rationale={<MatchRationaleBox breakdown={job.breakdown} weights={job.weights} />}
              />
            </div>
          );
        })}
      </div>
    );
  }

  /* ------------------------------- Saved jobs ------------------------------- */

  function renderSavedJobs() {
    if (savedJobsHook.loading) {
      return <LoadingSkeleton count={2} />;
    }
    if (savedJobsHook.error) {
      return (
        <ErrorBanner
          message={savedJobsHook.error}
          onRetry={savedJobsHook.retry}
        />
      );
    }
    if (latestSavedJobs.length === 0) {
      return (
        <EmptyState
          title="No saved jobs yet"
          message="Bookmark roles you want to revisit."
          action={
            <Link to="/jobs" className={PRIMARY_BTN}>
              Find jobs
            </Link>
          }
        />
      );
    }

    return (
      <ul className="mt-4 space-y-1">
        {latestSavedJobs.map((job) => {
          const isInactive = job.is_active === false;
          const company = job.company_name || "Healthcare employer";
          const place = job.city || job.location || "Location not specified";

          return (
            <li
              key={job.id}
              className="group -mx-3 flex items-center justify-between gap-3 rounded-xl px-3 py-3 transition-colors duration-300 hover:bg-[#F3F8FC]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <CompanyAvatar name={company} muted={isInactive} />
                <div className="min-w-0">
                  {isInactive ? (
                    <p className="truncate text-sm font-bold text-slate-500">
                      {job.title}
                    </p>
                  ) : (
                    <Link
                      to={`/jobs/${job.id}`}
                      state={{ from: "/pro/dashboard" }}
                      className="block truncate text-sm font-bold text-[#142D4E] transition-colors duration-300 hover:text-[#0F766E]"
                    >
                      {job.title}
                    </Link>
                  )}
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {company} · {place}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                {isInactive ? (
                  <div className="flex flex-col items-end gap-1">
                    <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                      No longer active
                    </span>
                    <button
                      type="button"
                      disabled={
                        !savedJobsHook.canToggle ||
                        Boolean(savedJobsHook.pendingIds[String(job.id)])
                      }
                      onClick={() => savedJobsHook.toggleSave(job)}
                      className="inline-flex items-center gap-1 rounded text-xs font-bold text-red-600 transition-all duration-300 hover:text-red-700 hover:underline active:scale-95 disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  </div>
                ) : (
                  <p className="text-xs font-medium text-slate-500">
                    {formatSavedDate(job.savedAt)}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  /* ------------------------------ Applications ------------------------------ */

  function renderApplicationActivity() {
    if (apps.loading) {
      return <LoadingSkeleton count={2} />;
    }
    if (apps.error) {
      return <ErrorBanner message={apps.error} onRetry={apps.retry} />;
    }
    if (latestApplications.length === 0) {
      return (
        <EmptyState
          title="No applications yet"
          message="Jobs you apply to will appear here."
        />
      );
    }

    return (
      <ul className="mt-4 space-y-1">
        {latestApplications.map((app) => (
          <li
            key={app.id}
            className="group -mx-3 flex items-center justify-between gap-3 rounded-xl px-3 py-3 transition-colors duration-300 hover:bg-[#F3F8FC]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <CompanyAvatar name={app.hospital} />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#142D4E]">
                  {app.role}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {app.hospital}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <span
                className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${APPLICATION_STATUS_STYLES[app.status] ||
                  "bg-[#E8F0F7] text-[#142D4E]"
                  }`}
              >
                {app.status}
              </span>
              {app.dateApplied && (
                <p className="mt-1 text-xs text-slate-400">
                  {formatShortDate(app.dateApplied)}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    );
  }

  /* --------------------------------- Layout --------------------------------- */

  return (
    <div className="space-y-6">
      <style>{MOTION_CSS}</style>

      <VerificationBanner role="EMPLOYEE" />

      {/* Hero: greeting + profile completion */}
      <section
        style={{ "--d": 0 }}
        className="pd-rise relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#0E2240] via-[#142D4E] to-[#0F4A5E] p-6 text-white shadow-[0_24px_50px_-24px_rgba(20,45,78,0.7)] sm:p-8"
      >
        {/* Decorative background (non-interactive) */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="pd-grid absolute inset-0" />
          <div className="pd-orb-a absolute -right-16 -top-20 h-72 w-72 rounded-full bg-[#18A999]/30 blur-3xl" />
          <div className="pd-orb-b absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-[#3B82F6]/20 blur-3xl" />
        </div>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-md">
            <p className="text-sm font-semibold text-[#5EEAD4]">
              {getGreeting()}
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Welcome back, {user?.full_name}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-base">
              See your strongest job matches and keep track of your next steps.
            </p>
            <Link
              to="/pro/preferences"
              className="group mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#142D4E] shadow-lg shadow-black/10 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#E6F7F4] hover:shadow-xl active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#142D4E] sm:w-auto"
            >
              Edit preferences
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>

          {!profileError && renderHeroProgress()}
        </div>
      </section>

      {profileError && (
        <div style={{ "--d": 1 }} className="pd-rise">
          <ErrorBanner message={profileError} onRetry={retryProfile} />
        </div>
      )}

      {/* Top AI job matches */}
      <section
        aria-labelledby="matches-title"
        style={{ "--d": 2 }}
        className="pd-rise space-y-4"
      >
        <SectionHeader
          id="matches-title"
          icon={Sparkle}
          title="Top AI job matches"
          subtitle="Ranked from your qualifications and preferences."
        />
        {savedJobsHook.error && (
          <ErrorBanner
            message={`Bookmark status unavailable: ${savedJobsHook.error}`}
            onRetry={savedJobsHook.retry}
          />
        )}
        {renderMatches()}
      </section>

      {/* Bottom row: saved jobs + application activity */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="saved-jobs-title"
          style={{ "--d": 5 }}
          className={`pd-rise ${CARD}`}
        >
          <SectionHeader
            id="saved-jobs-title"
            icon={Bookmark}
            title="Saved jobs"
            to="/pro/saved"
          />
          {renderSavedJobs()}
        </section>

        <section
          aria-labelledby="activity-title"
          style={{ "--d": 6 }}
          className={`pd-rise ${CARD}`}
        >
          <SectionHeader
            id="activity-title"
            icon={Briefcase}
            title="Application activity"
            to="/pro/applications"
          />
          {renderApplicationActivity()}
        </section>
      </div>
    </div>
  );
}