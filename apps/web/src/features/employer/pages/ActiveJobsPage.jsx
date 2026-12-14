import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Briefcase, Plus, RotateCcw, Sparkle, Trash2, Users } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import { deleteJob, getMyJobs, updateJob } from "@/services/jobService.js";
import { formatSalaryRange } from "@/utils/formatCurrency.js";

const PAGE_LIMIT = 10;

const STATUS_TABS = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
];

export default function ActiveJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") === "closed" ? "closed" : "open";
  const page = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);

  const [state, setState] = useState({
    jobs: [],
    pagination: { page: 1, limit: PAGE_LIMIT, total: 0, pages: 0 },
    loading: true,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);
  const [confirmCloseId, setConfirmCloseId] = useState(null);
  const [pendingJobId, setPendingJobId] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, loading: true, error: null }));

    getMyJobs({ page, limit: PAGE_LIMIT, status })
      .then(({ jobs, pagination }) => {
        if (!active) return;
        setState({
          jobs: Array.isArray(jobs) ? jobs : [],
          pagination: pagination || {
            page,
            limit: PAGE_LIMIT,
            total: 0,
            pages: 0,
          },
          loading: false,
          error: null,
        });
      })
      .catch((err) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          jobs: [],
          loading: false,
          error: getErrorMessage(err) || "Could not load your job postings.",
        }));
      });

    return () => {
      active = false;
    };
  }, [page, status, attempt]);

  function selectStatus(nextStatus) {
    if (nextStatus === status) return;
    setConfirmCloseId(null);
    setActionError(null);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextStatus === "closed") {
          next.set("status", "closed");
        } else {
          next.delete("status");
        }
        next.set("page", "1");
        return next;
      },
      { replace: true },
    );
  }

  function goToPage(nextPage) {
    setConfirmCloseId(null);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("page", String(Math.max(1, nextPage)));
      return next;
    });
  }

  function refreshAfterListRemoval() {
    if (state.jobs.length === 1 && page > 1) {
      goToPage(page - 1);
    } else {
      setAttempt((n) => n + 1);
    }
  }

  async function handleConfirmClose(jobId) {
    if (pendingJobId) return;
    setPendingJobId(jobId);
    setActionError(null);

    try {
      await deleteJob(jobId);
      setConfirmCloseId(null);
      refreshAfterListRemoval();
    } catch (err) {
      setActionError(getErrorMessage(err) || "Could not close this job posting.");
    } finally {
      setPendingJobId(null);
    }
  }

  async function handleReopen(jobId) {
    if (pendingJobId) return;
    setPendingJobId(jobId);
    setActionError(null);

    try {
      await updateJob(jobId, { isActive: true });
      refreshAfterListRemoval();
    } catch (err) {
      setActionError(
        getErrorMessage(err) || "Could not reopen this job posting.",
      );
    } finally {
      setPendingJobId(null);
    }
  }

  const { jobs, pagination, loading, error } = state;
  const totalCount = pagination?.total ?? jobs.length;
  const totalPages = pagination?.pages || 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#142D4E] sm:text-3xl">
            Job postings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {loading
              ? `Loading ${status} postings...`
              : status === "closed"
                ? `${totalCount} closed ${totalCount === 1 ? "role" : "roles"}`
                : `${totalCount} active ${totalCount === 1 ? "role" : "roles"} accepting applications`}
          </p>
        </div>

        <Link
          to="/employer/jobs/new"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#142D4E] px-4 text-sm font-bold text-white transition hover:bg-[#0F766E]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Post a job
        </Link>
      </header>

      <div
        role="group"
        aria-label="Job status filter"
        className="inline-flex rounded-lg border border-[#E7EFF7] bg-white p-1"
      >
        {STATUS_TABS.map((tab) => {
          const active = status === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              aria-pressed={active}
              onClick={() => selectStatus(tab.value)}
              className={`h-8 rounded-md px-4 text-xs font-bold transition ${
                active
                  ? "bg-[#142D4E] text-white"
                  : "text-slate-600 hover:text-[#142D4E]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {actionError && <ErrorBanner message={actionError} />}

      {loading ? (
        <LoadingSkeleton count={3} />
      ) : error ? (
        <ErrorBanner
          message={error}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : jobs.length === 0 ? (
        <EmptyState
          title={
            status === "closed"
              ? "No closed job postings"
              : "No active job postings yet"
          }
          message={
            status === "closed"
              ? "Jobs you close will appear here so you can review or reopen them later."
              : "Create a job posting to start receiving applications and AI candidate recommendations."
          }
          action={
            status === "closed" ? (
              <button
                type="button"
                onClick={() => selectStatus("open")}
                className="inline-flex items-center rounded-lg border border-[#E7EFF7] bg-white px-4 py-2 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999]"
              >
                View open jobs
              </button>
            ) : (
              <Link
                to="/employer/jobs/new"
                className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
              >
                Post a job
              </Link>
            )
          }
        />
      ) : (
        <>
          <ul className="space-y-4">
            {jobs.map((job) => {
              const place =
                job.city || job.location || "Location not specified";
              const applicantCount = Number(job.applicant_count) || 0;
              const isOpen = job.is_active !== false;
              const isConfirming = confirmCloseId === job.id;
              const isPending = pendingJobId === job.id;

              return (
                <li key={job.id}>
                  <article className="rounded-xl border border-[#E7EFF7] bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-extrabold text-[#142D4E] sm:text-lg">
                            {job.title}
                          </h2>
                          <span
                            className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                              isOpen
                                ? "bg-[#DDF5F0] text-[#0F6E64]"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {isOpen ? "Open" : "Closed"}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                          {[place, job.work_type, job.work_mode]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#0F766E]">
                          {formatSalaryRange(job.salary_min, job.salary_max)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 rounded-lg bg-[#F5F8FC] px-3 py-1.5 text-xs font-bold text-[#142D4E]">
                        <Users
                          className="h-3.5 w-3.5 text-[#18A999]"
                          aria-hidden="true"
                        />
                        <span>
                          {applicantCount}{" "}
                          {applicantCount === 1 ? "applicant" : "applicants"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7EFF7] pt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/employer/jobs/${job.id}/edit`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E7EFF7] bg-white px-3.5 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999]"
                        >
                          <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Link>
                        {isOpen && (
                          <Link
                            to={`/employer/matches?jobId=${encodeURIComponent(job.id)}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#142D4E] px-3.5 text-xs font-bold text-white transition hover:bg-[#0F766E]"
                          >
                            <Sparkle className="h-3.5 w-3.5" aria-hidden="true" />
                            View matches
                          </Link>
                        )}
                      </div>

                      {isOpen ? (
                        !isConfirming && (
                          <button
                            type="button"
                            disabled={Boolean(pendingJobId)}
                            onClick={() => {
                              setActionError(null);
                              setConfirmCloseId(job.id);
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E7EFF7] px-3 text-xs font-bold text-red-600 transition hover:border-red-200 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Close job
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(pendingJobId)}
                          onClick={() => handleReopen(job.id)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#18A999] bg-[#DDF5F0] px-3.5 text-xs font-bold text-[#0F6E64] transition hover:bg-[#c8efe7] disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          {isPending ? "Reopening..." : "Reopen job"}
                        </button>
                      )}
                    </div>

                    {isConfirming && (
                      <div
                        role="region"
                        aria-label={`Confirm closing ${job.title}`}
                        className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50/70 p-3.5"
                      >
                        <p className="text-xs text-[#243247] sm:text-sm">
                          Close <strong>{job.title}</strong>? It will move to
                          your Closed tab while existing applications stay
                          preserved.
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => setConfirmCloseId(null)}
                            className="h-8 rounded-lg border border-[#E7EFF7] bg-white px-3 text-xs font-bold text-[#142D4E] transition hover:border-slate-300"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleConfirmClose(job.id)}
                            className="h-8 rounded-lg bg-red-600 px-3 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
                          >
                            {isPending ? "Closing..." : "Confirm close"}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ul>

          {totalPages > 1 && (
            <nav
              aria-label="Job postings pagination"
              className="flex items-center justify-between rounded-xl border border-[#E7EFF7] bg-white px-4 py-3"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className="h-9 rounded-lg border border-[#E7EFF7] px-3.5 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] disabled:pointer-events-none disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs font-semibold text-slate-500 sm:text-sm">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 1)}
                className="h-9 rounded-lg border border-[#E7EFF7] px-3.5 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] disabled:pointer-events-none disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
