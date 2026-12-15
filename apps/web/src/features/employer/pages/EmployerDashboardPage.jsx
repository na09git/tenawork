import { Link } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  MessageSquare,
  Plus,
  Sparkle,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { useAuthStore } from "@/store/useAuthStore";
import VerificationBanner from "@/features/verification/components/VerificationBanner.jsx";
import ActiveJobRow from "../components/ActiveJobRow.jsx";
import RecruitmentStats from "../components/RecruitmentStats.jsx";
import useCandidateMatches from "../hooks/useCandidateMatches";
import useEmployerDashboard from "../hooks/useEmployerDashboard";

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1];

const QUICK_ACTIONS = [
  {
    label: "Create a job posting",
    description: "Publish an open role and set AI matching criteria",
    to: "/employer/jobs/new",
    icon: Plus,
  },
  {
    label: "Open AI matching",
    description: "Review ranked clinicians scored for your open roles",
    to: "/employer/matches",
    icon: Sparkle,
  },
  {
    label: "Check messages",
    description: "Respond to shortlisted candidates and inquiries",
    to: "/employer/messages",
    icon: MessageSquare,
  },
];

function getInitials(name) {
  if (!name) return "CN";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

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
    profileLoading,
    profileNotFound,
    profileError,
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
    profile?.company_name?.trim() ||
    user?.company_name?.trim() ||
    user?.full_name ||
    "Employer workspace";

  const showProfilePrompt =
    !profileLoading &&
    !profileError &&
    (profileNotFound ||
      !profile?.company_name?.trim() ||
      !profile?.location?.trim() ||
      !profile?.institution_type?.trim());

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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#18A999] px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-[#0F8F82]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Post a job
            </Link>
          }
        />
      );
    }

    return (
      <ul className="mt-4 divide-y divide-[#E7EFF7]">
        {visibleJobs.map((job, index) => (
          <motion.div
            key={job.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.3,
              delay: index * 0.05,
              ease: EASE_OUT_EXPO,
            }}
          >
            <ActiveJobRow job={job} />
          </motion.div>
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
      <div className="mt-4 space-y-4">
        <ul className="divide-y divide-[#E7EFF7]">
          {highlightedCandidates.map((candidate, index) => {
            const profileId =
              candidate.userId || candidate.candidateId || candidate.id;
            const linkState = {
              matchContext: {
                score: candidate.score,
                matchReasons: candidate.matchReasons,
              },
              from: "/employer/dashboard",
            };

            return (
              <motion.li
                key={candidate.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  duration: 0.3,
                  delay: index * 0.06,
                  ease: EASE_OUT_EXPO,
                }}
                className="group flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#18A999]/25 bg-[#DDF5F0]/70 text-xs font-extrabold text-[#0F6E64]">
                    {getInitials(candidate.name)}
                  </div>
                  <div className="min-w-0">
                    <Link
                      to={`/employer/candidates/${profileId}`}
                      state={linkState}
                      className="block truncate text-sm font-bold text-[#142D4E] transition-colors hover:underline group-hover:text-[#0F766E]"
                    >
                      {candidate.name}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {formatCandidateSubtitle(candidate)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {candidate.score !== null && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#18A999]/30 bg-[#DDF5F0] px-2.5 py-1 text-xs font-bold text-[#0F6E64]">
                      <Sparkle
                        className="h-3 w-3 text-[#0F766E]"
                        aria-hidden="true"
                      />
                      {candidate.score}%
                    </span>
                  )}
                  <Link
                    to={`/employer/candidates/${profileId}`}
                    state={linkState}
                    className="rounded-lg border border-[#E7EFF7] bg-white px-2.5 py-1 text-xs font-bold text-[#0F766E] transition hover:border-[#18A999]"
                  >
                    View
                  </Link>
                </div>
              </motion.li>
            );
          })}
        </ul>

        <Link
          to={`/employer/matches?jobId=${encodeURIComponent(latestJob.id)}`}
          className="group inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 px-4 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] hover:bg-[#DDF5F0]/40 hover:text-[#0F6E64]"
        >
          View ranked candidates
          <ArrowUpRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-8">
        <VerificationBanner role="EMPLOYER" />

        {showProfilePrompt && (
          <section
            aria-label="Complete institution profile"
            className="flex flex-col gap-3 rounded-2xl border border-[#18A999]/30 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DDF5F0] text-[#0F766E]">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#142D4E]">
                  Complete your institution profile
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  Add your hospital or clinic name, location, and facility type so candidates see accurate organization info on your roles.
                </p>
              </div>
            </div>

            <Link
              to="/employer/profile"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#142D4E] px-4 text-xs font-bold text-white transition hover:bg-[#0F766E]"
            >
              Update institution profile
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </section>
        )}

        {/* Elevated Workspace Header */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
          className="flex flex-col gap-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-7"
        >
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#DDF5F0]/70 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate">{institutionName}</span>
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#142D4E] sm:text-3xl">
              overview
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track open roles, matched candidates, and recruiting activity.
            </p>
          </div>

          <motion.div whileTap={{ scale: 0.98 }} className="shrink-0">
            <Link
              to="/employer/jobs/new"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#18A999] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-[#0F8F82] hover:shadow-md sm:w-auto"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Post a job
            </Link>
          </motion.div>
        </motion.header>

        {/* KPI Metrics */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.06, ease: EASE_OUT_EXPO }}
        >
          {renderStats()}
        </motion.div>

        {/* Middle Row: Active Jobs + AI Candidate Highlights */}
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.12, ease: EASE_OUT_EXPO }}
            aria-labelledby="employer-active-jobs-heading"
            className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E7EFF7] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DDF5F0] text-[#0F766E]">
                  <Briefcase className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2
                  id="employer-active-jobs-heading"
                  className="text-base font-extrabold text-[#142D4E] sm:text-lg"
                >
                  Active jobs
                </h2>
              </div>
              <Link
                to="/employer/jobs"
                className="group inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] transition hover:text-[#142D4E] sm:text-sm"
              >
                View all
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={jobsLoading ? "loading" : jobsError ? "error" : "loaded"}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {renderActiveJobs()}
              </motion.div>
            </AnimatePresence>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.16, ease: EASE_OUT_EXPO }}
            aria-labelledby="employer-highlights-heading"
            className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="flex items-start gap-2.5 border-b border-[#E7EFF7] pb-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DDF5F0] text-[#0F766E]">
                <Sparkle className="h-4 w-4 text-[#18A999]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="employer-highlights-heading"
                  className="text-base font-extrabold text-[#142D4E] sm:text-lg"
                >
                  AI candidate highlights
                </h2>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {latestJob
                    ? `Top recommendations for ${latestJob.title}`
                    : "Post an active role to view AI recommendations."}
                </p>
              </div>
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={
                  jobsLoading || matchesLoading
                    ? "loading"
                    : matchesError
                      ? "error"
                      : latestJob?.id || "empty"
                }
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {renderCandidateHighlights()}
              </motion.div>
            </AnimatePresence>
          </motion.section>
        </div>

        {/* Bottom Row: Activity Feed + Quick Actions */}
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.2, ease: EASE_OUT_EXPO }}
            aria-labelledby="employer-activity-heading"
            className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="mb-4 flex items-center gap-2.5 border-b border-[#E7EFF7] pb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F8FC] text-[#142D4E]">
                <Activity className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
              </div>
              <h2
                id="employer-activity-heading"
                className="text-base font-extrabold text-[#142D4E] sm:text-lg"
              >
                Activity feed
              </h2>
            </div>
            <EmptyState
              title="Not available yet"
              message="Recent application and shortlist updates will appear here once activity tracking is enabled."
            />
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.24, ease: EASE_OUT_EXPO }}
            aria-labelledby="employer-quick-actions-heading"
            className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="border-b border-[#E7EFF7] pb-4">
              <h2
                id="employer-quick-actions-heading"
                className="text-base font-extrabold text-[#142D4E] sm:text-lg"
              >
                Quick actions
              </h2>
            </div>
            <ul className="mt-4 space-y-2.5">
              {QUICK_ACTIONS.map(({ label, description, to, icon: Icon }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/50 p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#18A999]/60 hover:bg-[#EBF7F5]/60 hover:shadow-2xs"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#0F766E] shadow-2xs ring-1 ring-inset ring-[#E7EFF7] transition-colors group-hover:bg-[#18A999] group-hover:text-white group-hover:ring-[#18A999]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-[#142D4E] group-hover:text-[#0F6E64]">
                          {label}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {description}
                        </span>
                      </span>
                    </span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#0F766E]"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </motion.section>
        </div>
      </div>
    </MotionConfig>
  );
}