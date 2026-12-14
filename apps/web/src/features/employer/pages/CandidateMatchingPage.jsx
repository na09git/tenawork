import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Sparkle } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import CandidateCard from "../components/CandidateCard.jsx";
import useCandidateMatches from "../hooks/useCandidateMatches";
import { fetchAllEmployerJobs } from "../hooks/useEmployerDashboard";

const CONTROL_CLASS =
  "h-10 rounded-lg border border-[#E7EFF7] bg-white px-3 text-sm text-[#142D4E] transition hover:border-slate-300 focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15";

const SCORE_FILTERS = [
  { value: "all", label: "All scores" },
  { value: "80", label: "80%+ match" },
  { value: "60", label: "60%+ match" },
];

const SORT_OPTIONS = [
  { value: "score", label: "Highest match" },
  { value: "experience", label: "Most experience" },
];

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
      (a, b) => (Number(b.yearsExperience) || 0) - (Number(a.yearsExperience) || 0),
    );
  }

  return filtered;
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

  const currentUrl = `${location.pathname}${location.search}`;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
          Recruitment / AI matching
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#142D4E] sm:text-3xl">
          Ranked candidates
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {selectedJob
            ? `Compare the top ${candidates.length} matches for ${selectedJob.title}.`
            : "Select one of your active jobs to view AI-ranked candidate matches."}
        </p>
      </header>

      {jobsLoading ? (
        <LoadingSkeleton count={2} />
      ) : jobsError ? (
        <ErrorBanner
          message={jobsError}
          onRetry={() => setJobsAttempt((n) => n + 1)}
        />
      ) : jobs.length === 0 ? (
        <EmptyState
          title="No active jobs yet"
          message="Publish an active job posting first to compare matched healthcare candidates."
          action={
            <Link
              to="/employer/jobs/new"
              className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
            >
              Post a job
            </Link>
          }
        />
      ) : (
        <>
          {/* Role selector + filters */}
          <section
            aria-label="Matching role and filters"
            className="space-y-3 rounded-xl border border-[#E7EFF7] bg-white p-4 sm:p-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 flex-1 sm:max-w-xs">
                <label
                  htmlFor="match-job-select"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
                >
                  Role
                </label>
                <select
                  id="match-job-select"
                  value={selectedJob ? selectedJob.id : ""}
                  onChange={(e) => handleJobChange(e.target.value)}
                  className={`${CONTROL_CLASS} w-full font-semibold`}
                >
                  <option value="">Select an active role</option>
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title}
                      {job.city || job.location
                        ? ` (${job.city || job.location})`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>

              {selectedJob && candidates.length > 0 && (
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label
                      htmlFor="match-min-score"
                      className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
                    >
                      Score filter
                    </label>
                    <select
                      id="match-min-score"
                      value={minScore}
                      onChange={(e) => setMinScore(e.target.value)}
                      className={CONTROL_CLASS}
                    >
                      {SCORE_FILTERS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="match-sort-by"
                      className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
                    >
                      Sort by
                    </label>
                    <select
                      id="match-sort-by"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className={CONTROL_CLASS}
                    >
                      {SORT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <Sparkle
                className="h-3.5 w-3.5 shrink-0 text-[#18A999]"
                aria-hidden="true"
              />
              <span>
                Scores compare role requirements and candidate preferences.
                Review credentials before contacting candidates.
              </span>
            </p>
          </section>

          {isInvalidOrUnavailableJob ? (
            <EmptyState
              title="Role unavailable for matching"
              message="This job ID is invalid, closed, or belongs to another institution. Choose one of your active roles above."
              action={
                <button
                  type="button"
                  onClick={() => handleJobChange(jobs[0].id)}
                  className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
                >
                  Match {jobs[0].title}
                </button>
              }
            />
          ) : !selectedJob ? (
            <EmptyState
              title="No job selected"
              message="Choose an active role from the dropdown above to see top matched candidates."
            />
          ) : matchesLoading ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <LoadingSkeleton count={2} />
              <LoadingSkeleton count={2} />
            </div>
          ) : matchesError ? (
            <ErrorBanner message={matchesError} onRetry={refetchMatches} />
          ) : candidates.length === 0 ? (
            <EmptyState
              title="No candidate matches yet"
              message="Completed healthcare professional profiles matched to this role will appear here."
            />
          ) : visibleCandidates.length === 0 ? (
            <EmptyState
              title="No candidates match this score filter"
              message="Lower the minimum score filter to view all matched candidates for this role."
              action={
                <button
                  type="button"
                  onClick={() => setMinScore("all")}
                  className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
                >
                  Show all scores
                </button>
              }
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {visibleCandidates.map((candidate, index) => (
                <CandidateCard
                  key={candidate.id}
                  candidate={candidate}
                  rank={index + 1}
                  jobId={selectedJob.id}
                  fromUrl={currentUrl}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
