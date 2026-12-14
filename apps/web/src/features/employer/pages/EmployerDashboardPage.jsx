import { Link } from "react-router-dom";
import { ArrowRight, MessageSquare, Plus, Sparkle } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { useAuthStore } from "@/store/useAuthStore";
import ActiveJobRow from "../components/ActiveJobRow.jsx";
import RecruitmentStats from "../components/RecruitmentStats.jsx";
import useCandidateMatches from "../hooks/useCandidateMatches";
import useEmployerDashboard from "../hooks/useEmployerDashboard";

const QUICK_ACTIONS = [
  {
    label: "Create a job posting",
    to: "/employer/jobs/new",
    icon: Plus,
  },
  {
    label: "Open AI matching",
    to: "/employer/matches",
    icon: Sparkle,
  },
  {
    label: "Check messages",
    to: "/employer/messages",
    icon: MessageSquare,
  },
];

function formatCandidateSubtitle(candidate) {
  const expText =
    candidate.yearsExperience !== null &&
    candidate.yearsExperience !== undefined
      ? `${candidate.yearsExperience} ${candidate.yearsExperience === 1 ? "year" : "years"}`
      : null;

  const parts = [
    candidate.profession,
    candidate.highestQualification,
    expText,
    candidate.clinicalSpecialty,
  ].filter(Boolean);

  return parts.join(" · ") || candidate.location || "Completed profile";
}

export default function EmployerDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const {
    jobs,
    totalJobs,
    totalApplicants,
    loading: jobsLoading,
    error: jobsError,
    profile,
    retryJobs,
  } = useEmployerDashboard();

  const latestJob = jobs[0] || null;
  const {
    candidates,
    loading: matchesLoading,
    error: matchesError,
    refetch: refetchMatches,
  } = useCandidateMatches(latestJob?.id || null);

  const institutionName =
    profile?.company_name ||
    user?.company_name ||
    user?.full_name ||
    "Employer workspace";

  const visibleJobs = jobs.slice(0, 4);
  const highlightedCandidates = candidates.slice(0, 3);

  function renderStats() {
    if (jobsLoading) {
      return (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <LoadingSkeleton count={1} />
          <LoadingSkeleton count={1} />
          <LoadingSkeleton count={1} />
          <LoadingSkeleton count={1} />
        </div>
      );
    }

    if (jobsError) {
      return null;
    }

    return (
      <RecruitmentStats
        totalJobs={totalJobs}
        totalApplicants={totalApplicants}
        matchesCount={candidates.length}
        matchesLoading={matchesLoading}
        matchesError={matchesError}
        hasLatestJob={Boolean(latestJob)}
      />
    );
  }

  function renderActiveJobs() {
    if (jobsLoading) {
      return <LoadingSkeleton count={2} />;
    }

    if (jobsError) {
      return <ErrorBanner message={jobsError} onRetry={retryJobs} />;
    }

    if (visibleJobs.length === 0) {
      return (
        <EmptyState
          title="No active jobs yet"
          message="Post your first healthcare role to start receiving applications and AI candidate matches."
          action={
            <Link
              to="/employer/jobs/new"
              className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
            >
              Post a job
            </Link>
          }
        />
      );
    }

    return (
      <ul className="mt-3 divide-y divide-[#E7EFF7]">
        {visibleJobs.map((job) => (
          <ActiveJobRow key={job.id} job={job} />
        ))}
      </ul>
    );
  }

  function renderCandidateHighlights() {
    if (jobsLoading || (latestJob && matchesLoading)) {
      return <LoadingSkeleton count={2} />;
    }

    if (!latestJob) {
      return (
        <EmptyState
          title="No active role to match yet"
          message="Publish an open job posting to view top AI-ranked candidates."
        />
      );
    }

    if (matchesError) {
      return <ErrorBanner message={matchesError} onRetry={refetchMatches} />;
    }

    if (highlightedCandidates.length === 0) {
      return (
        <EmptyState
          title="No candidate matches yet"
          message="Completed clinician profiles matched to this role will appear here."
        />
      );
    }

    return (
      <div className="mt-3 space-y-4">
        <ul className="divide-y divide-[#E7EFF7]">
          {highlightedCandidates.map((candidate) => (
            <li
              key={candidate.id}
              className="flex items-start justify-between gap-3 py-3.5 first:pt-1 last:pb-0"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#142D4E]">
                  {candidate.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {formatCandidateSubtitle(candidate)}
                </p>
              </div>
              {candidate.score !== null && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#DDF5F0] px-2.5 py-1 text-xs font-bold text-[#0F6E64]">
                  <Sparkle className="h-3 w-3" aria-hidden="true" />
                  {candidate.score}% match
                </span>
              )}
            </li>
          ))}
        </ul>

        <Link
          to={`/employer/matches?jobId=${encodeURIComponent(latestJob.id)}`}
          className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999]"
        >
          View ranked candidates
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header / Greeting */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
            {institutionName}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#142D4E] sm:text-3xl">
            Recruitment overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track open roles, matched candidates and recruiting activity.
          </p>
        </div>

        <Link
          to="/employer/jobs/new"
          className="inline-flex h-11 w-full shrink-0 items-center justify-center rounded-lg bg-[#142D4E] px-5 text-sm font-bold text-white transition hover:bg-[#0F766E] sm:w-auto"
        >
          Post a job
        </Link>
      </header>

      {/* KPI Metrics */}
      {renderStats()}

      {/* Middle Row: Active Jobs + AI Candidate Highlights */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="employer-active-jobs-heading"
          className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="employer-active-jobs-heading"
              className="text-base font-extrabold text-[#142D4E] sm:text-lg"
            >
              Active jobs
            </h2>
            <Link
              to="/employer/jobs"
              className="text-xs font-bold text-[#0F766E] hover:underline sm:text-sm"
            >
              View all
            </Link>
          </div>
          {renderActiveJobs()}
        </section>

        <section
          aria-labelledby="employer-highlights-heading"
          className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6"
        >
          <h2
            id="employer-highlights-heading"
            className="flex items-center gap-2 text-base font-extrabold text-[#142D4E] sm:text-lg"
          >
            <Sparkle className="h-4 w-4 text-[#18A999]" aria-hidden="true" />
            AI candidate highlights
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {latestJob
              ? `Top recommendations for ${latestJob.title}`
              : "Post an active role to view AI recommendations."}
          </p>
          {renderCandidateHighlights()}
        </section>
      </div>

      {/* Bottom Row: Activity Feed (Empty) + Quick Actions */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="employer-activity-heading"
          className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6"
        >
          <h2
            id="employer-activity-heading"
            className="mb-3 text-base font-extrabold text-[#142D4E] sm:text-lg"
          >
            Activity feed
          </h2>
          <EmptyState
            title="Not available yet"
            message="Recent application and shortlist updates will appear here once activity tracking is enabled."
          />
        </section>

        <section
          aria-labelledby="employer-quick-actions-heading"
          className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6"
        >
          <h2
            id="employer-quick-actions-heading"
            className="text-base font-extrabold text-[#142D4E] sm:text-lg"
          >
            Quick actions
          </h2>
          <ul className="mt-3 divide-y divide-[#E7EFF7]">
            {QUICK_ACTIONS.map(({ label, to, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="flex items-center justify-between gap-3 py-3.5 text-sm font-bold text-[#142D4E] transition hover:text-[#0F766E] first:pt-1 last:pb-0"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className="h-4 w-4 text-[#0F766E]"
                      aria-hidden="true"
                    />
                    {label}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
