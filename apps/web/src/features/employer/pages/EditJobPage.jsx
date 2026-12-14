import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  Clock,
  ExternalLink,
  Hash,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import { getEmployerProfile } from "@/services/employerService.js";
import { getMyJobById, updateJob } from "@/services/jobService.js";
import { useAuthStore } from "@/store/useAuthStore";
import JobPostForm from "../components/JobPostForm.jsx";

const STATUS_STYLES = {
  OPEN: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  CLOSED: "bg-slate-100 text-slate-600 ring-slate-500/20",
  DRAFT: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

function EditJobSkeleton() {
  return (
    <div className="animate-pulse space-y-6" aria-hidden="true">
      {/* Header Skeleton */}
      <div className="rounded-2xl border border-[#E7EFF7] bg-white p-6 sm:p-8">
        <div className="h-4 w-36 rounded-md bg-slate-200/80" />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="h-7 w-64 rounded-lg bg-slate-200" />
            <div className="h-4 w-80 max-w-full rounded-md bg-slate-100" />
          </div>
          <div className="h-7 w-20 rounded-full bg-slate-200/80" />
        </div>
      </div>

      {/* Form Sections Skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-[#E7EFF7] bg-white p-6 space-y-4">
            <div className="h-5 w-40 rounded bg-slate-200" />
            <div className="h-11 w-full rounded-xl bg-slate-100" />
            <div className="grid grid-cols-2 gap-4">
              <div className="h-11 rounded-xl bg-slate-100" />
              <div className="h-11 rounded-xl bg-slate-100" />
            </div>
            <div className="h-32 w-full rounded-xl bg-slate-100" />
          </div>
        </div>
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E7EFF7] bg-white p-6 space-y-4">
            <div className="h-5 w-32 rounded bg-slate-200" />
            <div className="h-24 w-full rounded-xl bg-slate-100" />
            <div className="h-11 w-full rounded-xl bg-slate-200/80" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EditJobPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const [institutionName, setInstitutionName] = useState(
    user?.company_name || user?.full_name || "Your institution"
  );
  const [loadState, setLoadState] = useState({
    job: null,
    loading: true,
    error: null,
    notFound: false,
    forbidden: false,
  });
  const [attempt, setAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState(null);

  // Fetch job details and employer profile in parallel
  useEffect(() => {
    let active = true;

    setLoadState({
      job: null,
      loading: true,
      error: null,
      notFound: false,
      forbidden: false,
    });

    Promise.allSettled([getMyJobById(id), getEmployerProfile()]).then(
      ([jobResult, profileResult]) => {
        if (!active) return;

        if (
          profileResult.status === "fulfilled" &&
          profileResult.value?.company_name
        ) {
          setInstitutionName(profileResult.value.company_name);
        }

        if (jobResult.status === "fulfilled") {
          setLoadState({
            job: jobResult.value,
            loading: false,
            error: null,
            notFound: false,
            forbidden: false,
          });
        } else {
          const err = jobResult.reason;
          const status = err?.response?.status;
          setLoadState({
            job: null,
            loading: false,
            error:
              status === 404
                ? "This job posting may have been deleted or never existed."
                : status === 403
                  ? "Your account does not have permission to modify this job posting."
                  : getErrorMessage(err) || "Could not load job posting.",
            notFound: status === 404,
            forbidden: status === 403,
          });
        }
      }
    );

    return () => {
      active = false;
    };
  }, [id, attempt]);

  async function handleUpdate(payload) {
    setSubmitting(true);
    setSaveError(null);
    try {
      await updateJob(id, payload);
      navigate("/employer/jobs", { replace: true });
    } catch (err) {
      setSaveError(getErrorMessage(err) || "Could not update job posting.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  }

  const { job, loading, error, notFound, forbidden } = loadState;
  const normalizedStatus = job?.status?.toUpperCase() || "OPEN";
  const badgeStyle =
    STATUS_STYLES[normalizedStatus] ||
    "bg-teal-50 text-[#0F766E] ring-[#0F766E]/20";

  if (loading) {
    return <EditJobSkeleton />;
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Navigation & Elevated Page Header */}
      <header className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-7">
        {/* Breadcrumb Bar */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Link
              to="/employer/jobs"
              className="group inline-flex items-center gap-1.5 font-bold text-[#0F766E] transition-colors hover:text-[#142D4E]"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              Job postings
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            <span className="text-slate-400">Edit role</span>
          </div>

          {job?.id && (
            <Link
              to={`/jobs/${job.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7EFF7] bg-[#F5F8FC]/70 px-3 py-1.5 text-xs font-semibold text-[#142D4E] transition hover:border-[#0F766E]/30 hover:bg-white hover:text-[#0F766E]"
            >
              View public listing
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </nav>

        {/* Title & Context Metadata */}
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate text-2xl font-extrabold tracking-tight text-[#142D4E] sm:text-3xl">
                {job?.title ? `Edit: ${job.title}` : "Edit job posting"}
              </h1>
              {job?.status && (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ring-1 ring-inset ${badgeStyle}`}
                >
                  {job.status}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm text-slate-500">
              Refine role requirements, compensation range, or visibility status.
            </p>
          </div>
        </div>

        {/* Subtle Metadata Strip */}
        {job && (
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#E7EFF7] pt-4 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-[#0F766E]" />
              {institutionName}
            </span>
            {id && (
              <span className="inline-flex items-center gap-1 font-mono text-slate-400">
                <Hash className="h-3.5 w-3.5" />
                {id.slice(0, 8)}
              </span>
            )}
            {job.updated_at && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                Last updated{" "}
                {new Date(job.updated_at).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            )}
          </div>
        )}
      </header>

      {/* Main State Area */}
      {notFound || forbidden ? (
        <div className="rounded-2xl border border-[#E7EFF7] bg-white p-8 shadow-xs sm:p-12">
          <EmptyState
            title={
              forbidden
                ? "Not authorized to edit this job"
                : "Job posting not found"
            }
            message={error}
            action={
              <Link
                to="/employer/jobs"
                className="inline-flex items-center gap-2 rounded-xl bg-[#142D4E] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#0F766E] active:scale-[0.99]"
              >
                <ArrowLeft className="h-4 w-4" />
                Return to job postings
              </Link>
            }
          />
        </div>
      ) : error || !job ? (
        <div className="rounded-2xl border border-red-100 bg-white p-6 shadow-xs">
          <ErrorBanner
            message={error || "Could not load job posting."}
            onRetry={() => setAttempt((n) => n + 1)}
          />
        </div>
      ) : (
        <div className="transition-opacity duration-200">
          <JobPostForm
            mode="edit"
            initialJob={job}
            institutionName={institutionName}
            onSubmit={handleUpdate}
            serverError={saveError}
            submitting={submitting}
          />
        </div>
      )}
    </div>
  );
}