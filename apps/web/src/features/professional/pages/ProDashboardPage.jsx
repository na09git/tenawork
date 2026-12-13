import { Link } from "react-router-dom";
import { Sparkle } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import { useAuthStore } from "@/store/useAuthStore";
import JobMatchCard from "../components/JobMatchCard";
import MatchBadge from "../components/MatchBadge";
import MatchRationaleBox from "../components/MatchRationaleBox";
import useApplications from "../hooks/useApplication";
import useEmployeeProfile from "../hooks/useEmployeeProfile";
import useJobMatches from "../hooks/useJobMatches";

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

const STATUS_STYLES = {
  Applied: "bg-[#E8F0F7] text-[#142D4E]",
  "Under Review": "bg-[#E8F0F7] text-[#142D4E]",
  Shortlisted: "bg-[#DDF5F0] text-[#0F6E64]",
  Accepted: "bg-[#DDF5F0] text-[#0F6E64]",
  Rejected: "bg-red-50 text-red-700",
};

function formatShortDate(dateValue) {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function ProDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const firstName =
    user?.full_name?.trim().split(/\s+/)[0] || user?.email || "there";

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

  const topMatches = [...matches]
    .sort((a, b) => (Number(b?.score) || 0) - (Number(a?.score) || 0))
    .slice(0, 3);

  const latestApplications = apps.applications.slice(0, 3);

  const isProfileIncomplete =
    typeof matchesError === "string" &&
    matchesError.toLowerCase().includes("complete your profile");

  function renderProfileCompletion() {
    if (profileLoading) {
      return (
        <div
          role="status"
          aria-label="Loading profile completion"
          className="h-28 animate-pulse rounded-xl border border-[#E7EFF7] bg-white p-5"
        >
          <div className="h-4 w-40 rounded bg-[#E8F0F7]" />
          <div className="mt-4 h-2 w-full rounded-full bg-[#E8F0F7]" />
          <div className="mt-3 h-3 w-2/3 rounded bg-[#F5F8FC]" />
        </div>
      );
    }

    if (profileError) {
      return <ErrorBanner message={profileError} onRetry={retryProfile} />;
    }

    const { percent, message } = getCompletionSummary(profile);

    return (
      <section
        aria-label="Profile completion"
        className="rounded-xl border border-[#E7EFF7] bg-white p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#142D4E] sm:text-base">
            Profile completion
          </h2>
          <span className="text-sm font-extrabold text-[#0F766E] sm:text-base">
            {percent}%
          </span>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E8F0F7]">
          <div
            className="h-full rounded-full bg-[#18A999] transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-2.5 text-xs text-slate-500 sm:text-sm">{message}</p>
      </section>
    );
  }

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
            <Link
              to="/pro/preferences"
              className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
            >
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
            <Link
              to="/pro/preferences"
              className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
            >
              Update preferences
            </Link>
          }
        />
      );
    }

    return (
      <div className="grid gap-4 lg:grid-cols-3">
        {topMatches.map((job) => (
          <JobMatchCard
            key={job.id ?? job.job_id}
            job={job}
            badge={<MatchBadge score={job.score} />}
            rationale={<MatchRationaleBox breakdown={job.breakdown} />}
          />
        ))}
      </div>
    );
  }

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
      <ul className="mt-3 divide-y divide-[#E7EFF7]">
        {latestApplications.map((app) => (
          <li
            key={app.id}
            className="flex items-start justify-between gap-3 py-3.5 first:pt-1 last:pb-0"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#142D4E]">
                {app.role}
              </p>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {app.hospital}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <span
                className={`inline-block rounded-md px-2.5 py-1 text-xs font-bold ${
                  STATUS_STYLES[app.status] || "bg-[#E8F0F7] text-[#142D4E]"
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

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-2xl bg-[#142D4E] p-6 text-white sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#18A999]">
            Professional overview
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            See your strongest job matches and keep track of your next steps.
          </p>
        </div>
        <Link
          to="/pro/preferences"
          className="mt-5 inline-flex h-11 w-full shrink-0 items-center justify-center rounded-lg bg-white px-5 text-sm font-bold text-[#142D4E] transition hover:bg-[#E7EFF7] sm:mt-0 sm:w-auto"
        >
          Edit preferences
        </Link>
      </section>

      {/* Profile Completion */}
      {renderProfileCompletion()}

      {/* Top AI Job Matches */}
      <section aria-labelledby="matches-title" className="space-y-4">
        <div>
          <h2
            id="matches-title"
            className="flex items-center gap-2 text-lg font-extrabold text-[#142D4E]"
          >
            <Sparkle className="h-5 w-5 text-[#18A999]" />
            Top AI job matches
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Ranked from your qualifications and preferences.
          </p>
        </div>
        {renderMatches()}
      </section>

      {/* Application Activity (full width, latest 3) */}
      <section
        aria-labelledby="activity-title"
        className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6"
      >
        <h2
          id="activity-title"
          className="text-base font-extrabold text-[#142D4E] sm:text-lg"
        >
          Application activity
        </h2>
        {renderApplicationActivity()}
      </section>
    </div>
  );
}
