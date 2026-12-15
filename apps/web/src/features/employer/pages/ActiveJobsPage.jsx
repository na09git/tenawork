import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Archive,
  Banknote,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Clock,
  Laptop,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Sparkle,
  Users,
} from "lucide-react";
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

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1];

const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#18A999] font-bold text-white shadow-xs transition duration-200 hover:bg-[#0F8F82] hover:shadow-md active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18A999]";

function getInitials(title) {
  if (!title) return "JB";
  const words = title.trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function formatRelativeDate(dateValue) {
  if (!dateValue) return null;
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return null;
  const diffDays = Math.floor(
    (Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays <= 0) return "Posted today";
  if (diffDays === 1) return "Posted yesterday";
  if (diffDays < 30) return `Posted ${diffDays}d ago`;
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ActiveJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") === "closed" ? "closed" : "open";
  const page = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);

  const [state, setState] = useState({
    jobs: [],
    pagination: { page: 1, limit: PAGE_LIMIT, total: 0, pages: 0 },
    loading: true,
    error: null,
    viewKey: 0,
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
        setState((prev) => ({
          viewKey: prev.viewKey + 1,
          jobs: Array.isArray(jobs) ? jobs : [],
          pagination: pagination || {
            page,
            limit: PAGE_LIMIT,
            total: 0,
            pages: 0,
          },
          loading: false,
          error: null,
        }));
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
      setActionError(
        getErrorMessage(err) || "Could not close this job posting.",
      );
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

  const { jobs, pagination, loading, error, viewKey } = state;
  const totalCount = pagination?.total ?? jobs.length;
  const totalPages = pagination?.pages || 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="w-full max-w-[1600px] space-y-6 pb-8">
        {/* Elevated Page Header */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7EFF7] bg-[#F8FAFC] p-5 shadow-xs sm:p-7"
        >
          <div>

            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#142D4E] sm:text-3xl">
              Job postings
            </h1>
            <AnimatePresence mode="wait">
              <motion.p
                key={`${status}-${loading}-${totalCount}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="mt-1 text-sm text-slate-500"
              >
                {loading
                  ? `Loading ${status} postings...`
                  : status === "closed"
                    ? `${totalCount} closed ${totalCount === 1 ? "role" : "roles"}`
                    : `${totalCount} open ${totalCount === 1 ? "role" : "roles"} accepting applications`}
              </motion.p>
            </AnimatePresence>
          </div>

          <Link
            to="/employer/jobs/new"
            className={`${primaryBtn} h-10 px-4 text-sm`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Post a job
          </Link>
        </motion.header>

        {/* Brand-Teal Animated Status Switcher (#18A999) */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05, ease: EASE_OUT_EXPO }}
          className="flex items-center justify-between gap-4"
        >
          <div
            role="group"
            aria-label="Job status filter"
            className="inline-flex rounded-xl border border-[#DCEAE8] bg-white p-1 shadow-2xs"
          >
            {STATUS_TABS.map((tab) => {
              const active = status === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectStatus(tab.value)}
                  className={`relative flex h-9 w-28 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors duration-200 ${active
                    ? "text-white"
                    : "text-[#142D4E]/75 hover:text-[#142D4E]"
                    }`}
                >
                  {active && (
                    <motion.span
                      layoutId="activeJobsStatusPill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-lg bg-[#18A999] shadow-xs"
                    />
                  )}
                  <span
                    className={`relative z-10 h-1.5 w-1.5 rounded-full transition-colors ${active
                      ? "bg-white"
                      : tab.value === "open"
                        ? "bg-[#18A999]"
                        : "bg-slate-400"
                      }`}
                  />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        <AnimatePresence>
          {actionError && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <ErrorBanner message={actionError} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content Area */}
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <LoadingSkeleton count={3} />
            </motion.div>
          ) : error ? (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
            >
              <ErrorBanner
                message={error}
                onRetry={() => setAttempt((n) => n + 1)}
              />
            </motion.div>
          ) : jobs.length === 0 ? (
            <motion.div
              key={`empty-${status}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
              className="rounded-2xl border border-[#E7EFF7] bg-white p-8 shadow-xs"
            >
              <EmptyState
                title={
                  status === "closed"
                    ? "No closed job postings"
                    : "No open job postings yet"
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
                      className="inline-flex items-center rounded-xl border border-[#DCEAE8] bg-white px-4 py-2 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E]"
                    >
                      View open jobs
                    </button>
                  ) : (
                    <Link
                      to="/employer/jobs/new"
                      className={`${primaryBtn} px-4 py-2 text-sm`}
                    >
                      Post a job
                    </Link>
                  )
                }
              />
            </motion.div>
          ) : (
            <motion.div
              key={`data-${status}-${viewKey}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <ul className="space-y-4">
                <AnimatePresence mode="popLayout">
                  {jobs.map((job, index) => {
                    const location =
                      job.city || job.location || "Location not specified";
                    const workType = job.work_type || null;
                    const workMode = job.work_mode || null;
                    const salary = formatSalaryRange(
                      job.salary_min,
                      job.salary_max,
                    );
                    const summary =
                      job.summary || job.short_description || job.description;
                    const postedLabel = formatRelativeDate(
                      job.created_at || job.posted_at,
                    );
                    const applicantCount = Number(job.applicant_count) || 0;
                    const isOpen = job.is_active !== false;
                    const isConfirming = confirmCloseId === job.id;
                    const isPending = pendingJobId === job.id;

                    return (
                      <motion.li
                        key={job.id}
                        layout
                        initial={{ opacity: 0, y: 14 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          transition: {
                            duration: 0.34,
                            delay: Math.min(index, 8) * 0.045,
                            ease: EASE_OUT_EXPO,
                          },
                        }}
                        exit={{
                          opacity: 0,
                          scale: 0.98,
                          transition: { duration: 0.18 },
                        }}
                        transition={{
                          layout: {
                            type: "spring",
                            stiffness: 380,
                            damping: 32,
                          },
                        }}
                      >
                        <article
                          className={`group relative overflow-hidden rounded-2xl border p-5 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-16px_rgba(20,45,78,0.22)] sm:p-6 ${isOpen
                            ? "border-[#DCEAE8] bg-white hover:border-[#18A999]/60 hover:bg-[#EBF7F5]/60"
                            : "border-slate-200 bg-slate-50/80 hover:bg-white"
                            }`}
                        >
                          {/* Applicants link pill, top right */}
                          <Link
                            to={`/employer/jobs/${job.id}/applications`}
                            aria-label={`Review ${applicantCount} ${applicantCount === 1 ? "applicant" : "applicants"} for ${job.title}`}
                            className={`absolute right-4 top-4 inline-flex h-9 items-center gap-1.5 rounded-xl border bg-white px-3 text-xs font-bold shadow-2xs transition hover:border-[#18A999] hover:text-[#0F766E] ${isOpen
                              ? "border-[#DCEAE8] text-[#142D4E]"
                              : "border-slate-200 text-slate-600"
                              }`}
                          >
                            <Users
                              className="h-3.5 w-3.5 text-[#18A999]"
                              aria-hidden="true"
                            />
                            {applicantCount}{" "}
                            {applicantCount === 1 ? "applicant" : "applicants"}
                          </Link>

                          <div className="flex min-w-0 items-start gap-4">
                            {/* Initials tile */}
                            <div
                              className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border font-extrabold tracking-tight ${isOpen
                                ? "border-[#18A999]/25 bg-[#DDF5F0]/70 text-[#0F6E64]"
                                : "border-slate-200 bg-white text-slate-500"
                                }`}
                            >
                              <span className="text-sm">
                                {getInitials(job.title)}
                              </span>
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="pr-32 sm:pr-36">
                                <div className="mb-2 flex flex-wrap items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${isOpen
                                      ? "bg-[#DDF5F0] text-[#0F6E64]"
                                      : "bg-slate-200/80 text-slate-600"
                                      }`}
                                  >
                                    <span
                                      className={`h-1.5 w-1.5 rounded-full ${isOpen
                                        ? "bg-[#18A999]"
                                        : "bg-slate-500"
                                        }`}
                                    />
                                    {isOpen ? "Open" : "Closed"}
                                  </span>
                                </div>

                                <h2 className="text-base font-extrabold leading-snug text-[#142D4E] sm:text-lg">
                                  {job.title}
                                </h2>

                                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-slate-600 sm:text-sm">
                                  <span className="inline-flex items-center gap-1 text-slate-500">
                                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#18A999]" />
                                    {location}
                                  </span>
                                  {postedLabel && (
                                    <>
                                      <span
                                        className="hidden text-slate-300 sm:inline"
                                        aria-hidden="true"
                                      >
                                        •
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                                        <Clock className="h-3 w-3 shrink-0" />
                                        {postedLabel}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>

                              {summary && (
                                <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                                  {summary}
                                </p>
                              )}

                              {/* Tags */}
                              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                                {workType && (
                                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#18A999]/30 bg-[#EBF7F5] px-3 py-1 text-xs font-bold text-[#0F6E64] transition-colors duration-300 group-hover:bg-white">
                                    <Briefcase className="h-3 w-3" />
                                    {workType}
                                  </span>
                                )}
                                {workMode && (
                                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#142D4E]/15 bg-[#142D4E]/[0.05] px-3 py-1 text-xs font-bold text-[#142D4E] transition-colors duration-300 group-hover:bg-white">
                                    <Laptop className="h-3 w-3 text-[#0F766E]" />
                                    {workMode}
                                  </span>
                                )}
                                {salary && (
                                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                                    <Banknote className="h-3.5 w-3.5 text-amber-600" />
                                    {salary}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#DCEAE8] pt-4">
                            {isOpen && (
                              <Link
                                to={`/employer/matches?jobId=${encodeURIComponent(job.id)}`}
                                className={`${primaryBtn} h-9 px-3.5 text-xs`}
                              >
                                <Sparkle
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                View matches
                              </Link>
                            )}

                            <Link
                              to={`/employer/jobs/${job.id}/edit`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCEAE8] bg-white px-3.5 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F6E64]"
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Edit
                            </Link>

                            {isOpen ? (
                              !isConfirming && (
                                <button
                                  type="button"
                                  disabled={Boolean(pendingJobId)}
                                  onClick={() => {
                                    setActionError(null);
                                    setConfirmCloseId(job.id);
                                  }}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCEAE8] bg-white px-3.5 text-xs font-bold text-slate-600 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                                >
                                  <Archive
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Close job
                                </button>
                              )
                            ) : (
                              <button
                                type="button"
                                disabled={Boolean(pendingJobId)}
                                onClick={() => handleReopen(job.id)}
                                className={`${primaryBtn} h-9 px-3.5 text-xs disabled:opacity-50`}
                              >
                                <RotateCcw
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                {isPending ? "Reopening..." : "Reopen job"}
                              </button>
                            )}
                          </div>

                          <AnimatePresence>
                            {isConfirming && (
                              <motion.div
                                role="region"
                                aria-label={`Confirm closing ${job.title}`}
                                initial={{ opacity: 0, height: 0, y: -6 }}
                                animate={{
                                  opacity: 1,
                                  height: "auto",
                                  y: 0,
                                  transition: {
                                    duration: 0.25,
                                    ease: EASE_OUT_EXPO,
                                  },
                                }}
                                exit={{
                                  opacity: 0,
                                  height: 0,
                                  y: -6,
                                  transition: { duration: 0.18 },
                                }}
                                className="overflow-hidden"
                              >
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 p-3.5">
                                  <p className="text-xs text-[#243247] sm:text-sm">
                                    Close <strong>{job.title}</strong>? It will
                                    move to your Closed tab while existing
                                    applications stay preserved.
                                  </p>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() => setConfirmCloseId(null)}
                                      className="h-8 rounded-lg border border-[#DCEAE8] bg-white px-3 text-xs font-bold text-[#142D4E] transition hover:border-slate-300"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() => handleConfirmClose(job.id)}
                                      className="h-8 rounded-lg bg-red-600 px-3 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
                                    >
                                      {isPending
                                        ? "Closing..."
                                        : "Confirm close"}
                                    </button>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </article>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>

              {totalPages > 1 && (
                <motion.nav
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                  aria-label="Job postings pagination"
                  className="flex items-center justify-between rounded-2xl border border-[#DCEAE8] bg-white px-4 py-3 shadow-2xs"
                >
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => goToPage(page - 1)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#DCEAE8] pl-2.5 pr-3.5 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E] disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Previous
                  </button>
                  <span className="text-xs font-semibold text-slate-500 sm:text-sm">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => goToPage(page + 1)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#DCEAE8] pl-3.5 pr-2.5 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E] disabled:pointer-events-none disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </motion.nav>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}