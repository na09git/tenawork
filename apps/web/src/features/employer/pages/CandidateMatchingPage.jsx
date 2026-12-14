import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ArrowUpDown,
  Briefcase,
  Check,
  ChevronDown,
  Filter,
  Sparkle,
  Users,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import CandidateCard from "../components/CandidateCard.jsx";
import CandidateDossierDrawer from "../components/CandidateDossierDrawer.jsx";
import useCandidateMatches from "../hooks/useCandidateMatches";
import { fetchAllEmployerJobs } from "../hooks/useEmployerDashboard";

const SCORE_FILTERS = [
  { value: "all", label: "All scores" },
  { value: "80", label: "80%+ match" },
  { value: "60", label: "60%+ match" },
];

const SORT_OPTIONS = [
  { value: "score", label: "Highest match" },
  { value: "experience", label: "Most experience" },
];

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1];

export function filterAndSortCandidates(
  candidates,
  { minScore = "all", sortBy = "score" } = {},
) {
  const threshold = minScore === "all" ? null : Number(minScore);
  const filtered = Array.isArray(candidates)
    ? candidates.filter((candidate) => {
      if (threshold === null) return true;
      return candidate.score !== null && candidate.score >= threshold;
    })
    : [];

  if (sortBy === "experience") {
    return [...filtered].sort(
      (a, b) =>
        (Number(b.yearsExperience) || 0) - (Number(a.yearsExperience) || 0),
    );
  }

  return filtered;
}

/**
 * Branded, Framer Motion–animated role dropdown matching #142D4E / #18A999 / #DDF5F0
 */
function BrandRoleSelect({ jobs, selectedJob, onChange }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id="match-job-select"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-10 w-full items-center justify-between gap-2.5 rounded-xl border bg-white px-3.5 text-left text-sm font-semibold transition-all duration-150 ${open
            ? "border-[#18A999] ring-4 ring-[#18A999]/15"
            : "border-[#E7EFF7] hover:border-[#18A999]/60"
          }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Briefcase className="h-4 w-4 shrink-0 text-[#0F766E]" />
          <span
            className={`truncate ${selectedJob ? "text-[#142D4E]" : "font-normal text-slate-400"
              }`}
          >
            {selectedJob
              ? `${selectedJob.title}${selectedJob.city || selectedJob.location
                ? ` (${selectedJob.city || selectedJob.location})`
                : ""
              }`
              : "Select an active role"}
          </span>
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
          className="shrink-0"
        >
          <ChevronDown
            className={`h-4 w-4 ${open ? "text-[#0F766E]" : "text-slate-400"}`}
          />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            aria-labelledby="match-job-select"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
            className="absolute left-0 right-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[#E7EFF7] bg-white p-1.5 shadow-xl shadow-[#142D4E]/10 ring-1 ring-[#142D4E]/5"
          >
            {jobs.map((job) => {
              const isSelected =
                selectedJob && String(selectedJob.id) === String(job.id);
              const place = job.city || job.location;
              return (
                <li
                  key={job.id}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(String(job.id));
                    setOpen(false);
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors ${isSelected
                      ? "bg-[#DDF5F0] font-bold text-[#0F6E64]"
                      : "font-medium text-[#142D4E] hover:bg-[#F5F8FC]"
                    }`}
                >
                  <div className="min-w-0">
                    <p className="truncate">{job.title}</p>
                    {place && (
                      <p
                        className={`truncate text-[11px] ${isSelected ? "text-[#0F766E]" : "text-slate-400"
                          }`}
                      >
                        {place}
                      </p>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-[#0F766E]" />
                  )}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function CandidateMatchingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const selectedJobId = searchParams.get("jobId") ?? "";

  const [jobsState, setJobsState] = useState({
    jobs: [],
    loading: true,
    error: null,
  });
  const [jobsAttempt, setJobsAttempt] = useState(0);
  const [minScore, setMinScore] = useState("all");
  const [sortBy, setSortBy] = useState("score");
  const [drawerCandidate, setDrawerCandidate] = useState(null);
  const drawerTriggerRef = useRef(null);

  useEffect(() => {
    let active = true;
    setJobsState((prev) => ({ ...prev, loading: true, error: null }));

    fetchAllEmployerJobs()
      .then(({ jobs }) => {
        if (!active) return;
        setJobsState({ jobs, loading: false, error: null });
      })
      .catch((err) => {
        if (!active) return;
        setJobsState({
          jobs: [],
          loading: false,
          error: getErrorMessage(err) || "Could not load your active jobs.",
        });
      });

    return () => {
      active = false;
    };
  }, [jobsAttempt]);

  const { jobs, loading: jobsLoading, error: jobsError } = jobsState;

  const selectedJob = useMemo(() => {
    if (jobsLoading || !selectedJobId) return null;
    return jobs.find((job) => String(job.id) === String(selectedJobId)) || null;
  }, [jobs, jobsLoading, selectedJobId]);

  const isInvalidOrUnavailableJob = Boolean(
    !jobsLoading && !jobsError && selectedJobId && !selectedJob,
  );

  // Only fetch candidate matches when selectedJobId resolves to one of the employer's active jobs
  const {
    candidates,
    loading: matchesLoading,
    error: matchesError,
    refetch: refetchMatches,
  } = useCandidateMatches(selectedJob ? selectedJob.id : null);

  const visibleCandidates = useMemo(
    () => filterAndSortCandidates(candidates, { minScore, sortBy }),
    [candidates, minScore, sortBy],
  );

  const handleJobChange = useCallback(
    (nextJobId) => {
      setDrawerCandidate(null);
      setMinScore("all");
      setSortBy("score");
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextJobId) {
            next.set("jobId", nextJobId);
          } else {
            next.delete("jobId");
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleOpenDrawer = useCallback((candidate, triggerEl) => {
    drawerTriggerRef.current = triggerEl || null;
    setDrawerCandidate(candidate);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setDrawerCandidate(null);
  }, []);

  const currentUrl = `${location.pathname}${location.search}`;

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-8">
        {/* Animated Page Header */}
        <motion.header
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
          className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
                <Sparkle className="h-3.5 w-3.5 text-[#18A999]" />
                Recruitment / AI matching
              </p>
              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#142D4E] sm:text-3xl">
                Ranked candidates
              </h1>
              <AnimatePresence mode="wait">
                <motion.p
                  key={selectedJob ? selectedJob.id : "unselected"}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="mt-1 text-sm text-slate-500"
                >
                  {selectedJob
                    ? `Compare the top ${candidates.length} AI-ranked matches for ${selectedJob.title}.`
                    : "Select one of your active jobs to view AI-ranked candidate matches."}
                </motion.p>
              </AnimatePresence>
            </div>

            {selectedJob && !matchesLoading && candidates.length > 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#18A999]/25 bg-[#DDF5F0]/60 px-3.5 py-2 text-xs font-bold text-[#0F6E64]"
              >
                <Users className="h-4 w-4 text-[#0F766E]" />
                <span>
                  Showing {visibleCandidates.length} of {candidates.length}{" "}
                  matches
                </span>
              </motion.div>
            )}
          </div>
        </motion.header>

        {jobsLoading ? (
          <LoadingSkeleton count={2} />
        ) : jobsError ? (
          <ErrorBanner
            message={jobsError}
            onRetry={() => setJobsAttempt((n) => n + 1)}
          />
        ) : jobs.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
          >
            <EmptyState
              title="No active jobs yet"
              message="Publish an active job posting first to compare matched healthcare candidates."
              action={
                <Link
                  to="/employer/jobs/new"
                  className="inline-flex items-center rounded-xl bg-[#142D4E] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0F766E]"
                >
                  Post a job
                </Link>
              }
            />
          </motion.div>
        ) : (
          <>
            {/* Role selector + animated segmented filter controls */}
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.06, ease: EASE_OUT_EXPO }}
              aria-label="Matching role and filters"
              className="space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-4 shadow-xs sm:p-5"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-0 flex-1 lg:max-w-sm">
                  <label
                    htmlFor="match-job-select"
                    className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-slate-500"
                  >
                    Active role
                  </label>
                  <BrandRoleSelect
                    jobs={jobs}
                    selectedJob={selectedJob}
                    onChange={handleJobChange}
                  />
                </div>

                <AnimatePresence>
                  {selectedJob && candidates.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                      className="flex flex-wrap items-end gap-4"
                    >
                      {/* Animated Score Filter Pills */}
                      <div>
                        <span className="mb-1.5 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                          <Filter className="h-3 w-3 text-[#0F766E]" />
                          Score threshold
                        </span>
                        <div
                          role="group"
                          aria-label="Minimum match score"
                          className="inline-flex rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-1"
                        >
                          {SCORE_FILTERS.map((opt) => {
                            const active = minScore === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => setMinScore(opt.value)}
                                className={`relative rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${active
                                    ? "text-white"
                                    : "text-[#142D4E]/75 hover:text-[#142D4E]"
                                  }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="scoreFilterPill"
                                    transition={{
                                      type: "spring",
                                      stiffness: 420,
                                      damping: 32,
                                    }}
                                    className="absolute inset-0 rounded-lg bg-[#142D4E] shadow-2xs"
                                  />
                                )}
                                <span className="relative z-10">
                                  {opt.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Animated Sort Pills */}
                      <div>
                        <span className="mb-1.5 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                          <ArrowUpDown className="h-3 w-3 text-[#0F766E]" />
                          Sort order
                        </span>
                        <div
                          role="group"
                          aria-label="Sort candidates by"
                          className="inline-flex rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-1"
                        >
                          {SORT_OPTIONS.map((opt) => {
                            const active = sortBy === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => setSortBy(opt.value)}
                                className={`relative rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${active
                                    ? "text-[#0F6E64]"
                                    : "text-[#142D4E]/75 hover:text-[#142D4E]"
                                  }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="sortByPill"
                                    transition={{
                                      type: "spring",
                                      stiffness: 420,
                                      damping: 32,
                                    }}
                                    className="absolute inset-0 rounded-lg bg-[#DDF5F0] ring-1 ring-inset ring-[#18A999]/40"
                                  />
                                )}
                                <span className="relative z-10">
                                  {opt.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <p className="flex items-center gap-1.5 border-t border-[#E7EFF7] pt-3 text-xs text-slate-500">
                <Sparkle
                  className="h-3.5 w-3.5 shrink-0 text-[#18A999]"
                  aria-hidden="true"
                />
                <span>
                  Scores compare role requirements and candidate preferences.
                  Review credentials before contacting candidates.
                </span>
              </p>
            </motion.section>

            {/* Results / States Area */}
            <AnimatePresence mode="wait">
              {isInvalidOrUnavailableJob ? (
                <motion.div
                  key="invalid-job"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                >
                  <EmptyState
                    title="Role unavailable for matching"
                    message="This job ID is invalid, closed, or belongs to another institution. Choose one of your active roles above."
                    action={
                      <button
                        type="button"
                        onClick={() => handleJobChange(jobs[0].id)}
                        className="inline-flex items-center rounded-xl bg-[#142D4E] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0F766E]"
                      >
                        Match {jobs[0].title}
                      </button>
                    }
                  />
                </motion.div>
              ) : !selectedJob ? (
                <motion.div
                  key="no-job-selected"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                >
                  <EmptyState
                    title="No job selected"
                    message="Choose an active role from the dropdown above to see top matched candidates."
                  />
                </motion.div>
              ) : matchesLoading ? (
                <motion.div
                  key="matches-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="grid gap-4 lg:grid-cols-2"
                >
                  <LoadingSkeleton count={2} />
                  <LoadingSkeleton count={2} />
                </motion.div>
              ) : matchesError ? (
                <motion.div
                  key="matches-error"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <ErrorBanner message={matchesError} onRetry={refetchMatches} />
                </motion.div>
              ) : candidates.length === 0 ? (
                <motion.div
                  key="no-candidates"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                >
                  <EmptyState
                    title="No candidate matches yet"
                    message="Completed healthcare professional profiles matched to this role will appear here."
                  />
                </motion.div>
              ) : visibleCandidates.length === 0 ? (
                <motion.div
                  key="no-filtered-candidates"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                >
                  <EmptyState
                    title="No candidates match this score filter"
                    message="Lower the minimum score filter to view all matched candidates for this role."
                    action={
                      <button
                        type="button"
                        onClick={() => setMinScore("all")}
                        className="inline-flex items-center rounded-xl bg-[#142D4E] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0F766E]"
                      >
                        Show all scores
                      </button>
                    }
                  />
                </motion.div>
              ) : (
                <motion.div
                  key={`results-${selectedJob.id}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="grid gap-4 lg:grid-cols-2"
                >
                  <AnimatePresence mode="popLayout">
                    {visibleCandidates.map((candidate, index) => (
                      <motion.div
                        key={candidate.id}
                        layout
                        initial={{ opacity: 0, y: 14, scale: 0.985 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          scale: 1,
                          transition: {
                            duration: 0.32,
                            delay: Math.min(index * 0.045, 0.35),
                            ease: EASE_OUT_EXPO,
                          },
                        }}
                        exit={{
                          opacity: 0,
                          scale: 0.96,
                          transition: { duration: 0.18 },
                        }}
                        transition={{
                          layout: {
                            type: "spring",
                            stiffness: 380,
                            damping: 32,
                          },
                        }}
                        whileHover={{ y: -2 }}
                      >
                        <CandidateCard
                          candidate={candidate}
                          rank={index + 1}
                          jobId={selectedJob.id}
                          fromUrl={currentUrl}
                          onViewProfile={handleOpenDrawer}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}

        <CandidateDossierDrawer
          open={Boolean(drawerCandidate)}
          candidateId={
            drawerCandidate
              ? drawerCandidate.userId ||
              drawerCandidate.candidateId ||
              drawerCandidate.id
              : null
          }
          candidateName={drawerCandidate?.name}
          jobId={selectedJob?.id || null}
          matchContext={
            drawerCandidate
              ? {
                score: drawerCandidate.score,
                matchReasons: drawerCandidate.matchReasons,
              }
              : null
          }
          fromUrl={currentUrl}
          onClose={handleCloseDrawer}
          returnFocusRef={drawerTriggerRef}
        />
      </div>
    </MotionConfig>
  );
}