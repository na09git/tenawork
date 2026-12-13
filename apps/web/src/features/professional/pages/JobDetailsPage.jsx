import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Bookmark, CheckCircle2, MapPin } from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import { getErrorMessage } from "@/services/apiClient";
import { createApplication } from "@/services/applicationService";
import { getJob } from "@/services/jobService";
import { useAuthStore } from "@/store/useAuthStore";
import { formatSalaryRange } from "@/utils/formatCurrency";
import {
  buildAuthRedirectPath,
  getSafeInternalPath,
} from "@/utils/safeRedirect";
import useApplications from "../hooks/useApplication";
import useSavedJobs from "../hooks/useSavedJobs";

const MAX_COVER_LETTER = 2000;

export default function JobDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const isLoggedIn = Boolean(user && token);
  const isEmployee = isLoggedIn && user?.role === "EMPLOYEE";
  const isVisitor = !isLoggedIn;
  const isEmployer = isLoggedIn && !isEmployee;

  const backTo = getSafeInternalPath(location.state?.from, "/jobs") || "/jobs";
  const currentUrl = `${location.pathname}${location.search}`;

  function redirectToAuth(forceLogin = false) {
    const hasSignedIn =
      forceLogin || localStorage.getItem("tenawork.hasSignedIn") === "true";
    navigate(buildAuthRedirectPath({ hasSignedIn, returnTo: currentUrl }));
  }

  const apps = useApplications();
  const existingApp = apps.applications.find(
    (app) => String(app.jobId) === String(id),
  );
  const savedJobsHook = useSavedJobs();

  const [jobState, setJobState] = useState({
    job: null,
    loading: true,
    error: null,
    notFound: false,
  });
  const [attempt, setAttempt] = useState(0);

  const [coverLetter, setCoverLetter] = useState("");
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState(null);
  const [appliedStatus, setAppliedStatus] = useState(null);
  const [alreadyAppliedNotice, setAlreadyAppliedNotice] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    let active = true;
    setJobState({ job: null, loading: true, error: null, notFound: false });

    getJob(id)
      .then((job) => {
        if (!active) return;
        setJobState({ job, loading: false, error: null, notFound: false });
      })
      .catch((err) => {
        if (!active) return;
        const isNotFound = err.response?.status === 404;
        setJobState({
          job: null,
          loading: false,
          error: isNotFound
            ? "This job was not found or is no longer active."
            : getErrorMessage(err) || "Could not load job details.",
          notFound: isNotFound,
        });
      });

    return () => {
      active = false;
    };
  }, [id, attempt]);

  async function handleApply(e) {
    e.preventDefault();
    if (isVisitor) {
      redirectToAuth(false);
      return;
    }
    if (!isEmployee || submittingRef.current || existingApp || appliedStatus) {
      return;
    }

    submittingRef.current = true;
    setApplying(true);
    setApplyError(null);
    setAlreadyAppliedNotice(false);

    try {
      await createApplication(id, coverLetter.trim());
      setAppliedStatus("Applied");
      apps.retry();
    } catch (err) {
      const status = err.response?.status;
      if (status === 401 || !useAuthStore.getState().user) {
        redirectToAuth(true);
        return;
      }
      if (status === 409) {
        setAlreadyAppliedNotice(true);
        setAppliedStatus(existingApp?.status || "Applied");
        apps.retry();
      } else if (status === 404) {
        setApplyError(
          "This job is no longer active and cannot accept applications.",
        );
      } else {
        setApplyError(
          getErrorMessage(err) || "Could not submit your application.",
        );
      }
    } finally {
      submittingRef.current = false;
      setApplying(false);
    }
  }

  async function handleToggleSave() {
    if (isVisitor) {
      redirectToAuth(false);
      return;
    }
    if (!isEmployee || !job) return;
    const result = await savedJobsHook.toggleSave(job);
    if (result?.authRequired) {
      redirectToAuth(true);
    }
  }

  const { job, loading, error, notFound } = jobState;
  const effectiveAppliedStatus = isEmployee
    ? existingApp?.status || appliedStatus
    : null;
  const isJobSaved = isEmployee ? savedJobsHook.isSaved(id) : false;
  const isBookmarkDisabled = isEmployee
    ? !savedJobsHook.canToggle || Boolean(savedJobsHook.pendingIds[String(id)])
    : false;

  return (
    <div className="space-y-6">
      <Link
        to={backTo}
        className="inline-flex items-center gap-2 text-sm font-bold text-[#0F766E] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Find Jobs
      </Link>

      {loading ? (
        <LoadingSkeleton count={2} />
      ) : error || !job ? (
        <div className="space-y-4">
          <ErrorBanner
            message={error || "Job not found."}
            onRetry={notFound ? undefined : () => setAttempt((n) => n + 1)}
          />
          <Link
            to={backTo}
            className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
          >
            Browse active jobs
          </Link>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <article className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {job.work_type && (
                  <span className="rounded-md bg-[#E8F0F7] px-2.5 py-1 text-xs font-bold text-[#142D4E]">
                    {job.work_type}
                  </span>
                )}
                {job.work_mode && (
                  <span className="rounded-md bg-[#DDF5F0] px-2.5 py-1 text-xs font-bold text-[#0F6E64]">
                    {job.work_mode}
                  </span>
                )}
                {job.institution_type && (
                  <span className="rounded-md border border-[#E7EFF7] px-2.5 py-1 text-xs font-semibold text-slate-600">
                    {job.institution_type}
                  </span>
                )}
              </div>

              {(isEmployee || isVisitor) && (
                <button
                  type="button"
                  disabled={isBookmarkDisabled}
                  onClick={handleToggleSave}
                  aria-pressed={isJobSaved}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition disabled:pointer-events-none disabled:opacity-40 ${
                    isJobSaved
                      ? "border-[#18A999] bg-[#DDF5F0] text-[#0F766E]"
                      : "border-[#E7EFF7] bg-white text-[#142D4E] hover:border-[#18A999]"
                  }`}
                >
                  <Bookmark
                    className="h-4 w-4"
                    fill={isJobSaved ? "currentColor" : "none"}
                  />
                  {isJobSaved ? "Saved" : "Save job"}
                </button>
              )}
            </div>

            {isEmployee && savedJobsHook.error && (
              <div className="mt-3">
                <ErrorBanner
                  message={`Saved status unavailable: ${savedJobsHook.error}`}
                  onRetry={savedJobsHook.retry}
                />
              </div>
            )}

            <h1 className="mt-4 text-2xl font-extrabold text-[#142D4E]">
              {job.title}
            </h1>
            <p className="mt-1 text-base font-semibold text-slate-600">
              {job.company_name || "Healthcare employer"}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#18A999]" />
                {job.city || job.location || "Location not specified"}
                {job.city &&
                job.location &&
                job.city.toLowerCase() !== job.location.toLowerCase()
                  ? ` (${job.location})`
                  : ""}
              </span>
              <span className="font-semibold text-[#0F766E]">
                {formatSalaryRange(job.salary_min, job.salary_max)}
              </span>
            </div>

            <div className="mt-6 border-t border-[#E7EFF7] pt-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Role overview
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#243247]">
                {job.description || "No description provided."}
              </p>
            </div>

            {(Array.isArray(job.languages) && job.languages.length > 0) ||
            (Array.isArray(job.health_priorities) &&
              job.health_priorities.length > 0) ||
            job.culture ? (
              <div className="mt-6 grid gap-4 border-t border-[#E7EFF7] pt-5 sm:grid-cols-2">
                {Array.isArray(job.languages) && job.languages.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold text-[#142D4E]">
                      Languages
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {job.languages.join(", ")}
                    </p>
                  </div>
                )}
                {Array.isArray(job.health_priorities) &&
                  job.health_priorities.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-[#142D4E]">
                        Care priorities
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        {job.health_priorities.join(", ")}
                      </p>
                    </div>
                  )}
                {job.culture && (
                  <div>
                    <h3 className="text-xs font-bold text-[#142D4E]">
                      Team culture
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">{job.culture}</p>
                  </div>
                )}
              </div>
            ) : null}
          </article>

          <aside className="rounded-xl border border-[#E7EFF7] bg-white p-5">
            <h2 className="text-lg font-extrabold text-[#142D4E]">
              Apply for this role
            </h2>

            {isEmployer ? (
              <div className="mt-4 rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] p-4 text-sm text-[#142D4E]">
                <p className="font-bold">
                  Only professionals can apply to jobs.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  You can browse open roles here, while applications are open to
                  healthcare professional accounts.
                </p>
              </div>
            ) : isVisitor ? (
              <div className="mt-4 space-y-4">
                <p className="text-sm text-slate-600">
                  Sign in or create a healthcare professional account to apply
                  for this role.
                </p>
                <button
                  type="button"
                  onClick={() => redirectToAuth(false)}
                  className="h-11 w-full rounded-lg bg-[#142D4E] text-sm font-bold text-white transition hover:bg-[#0F766E]"
                >
                  Apply now
                </button>
              </div>
            ) : effectiveAppliedStatus ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-start gap-2.5 rounded-lg bg-[#DDF5F0] p-3.5 text-sm text-[#0F6E64]">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="font-bold">
                      Status: {effectiveAppliedStatus}
                    </p>
                    <p className="mt-0.5 text-xs">
                      {alreadyAppliedNotice
                        ? "You have already applied to this job."
                        : "Your application has been submitted."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled
                  className="h-11 w-full rounded-lg bg-[#E7EFF7] text-sm font-bold text-slate-500"
                >
                  Already applied
                </button>
              </div>
            ) : (
              <form onSubmit={handleApply} className="mt-4 space-y-4">
                {applyError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    {applyError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="apply-cover-letter"
                    className="mb-1.5 block text-xs font-bold text-[#142D4E]"
                  >
                    Cover letter (optional)
                  </label>
                  <textarea
                    id="apply-cover-letter"
                    rows={5}
                    maxLength={MAX_COVER_LETTER}
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                    placeholder="Briefly highlight your relevant clinical experience..."
                    disabled={applying}
                    className="w-full rounded-lg border border-[#E7EFF7] bg-white p-3 text-sm text-[#142D4E] transition hover:border-slate-300 focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                  />
                  <p className="mt-1 text-right text-xs tabular-nums text-slate-400">
                    {coverLetter.length}/{MAX_COVER_LETTER}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={applying}
                  className="h-11 w-full rounded-lg bg-[#142D4E] text-sm font-bold text-white transition hover:bg-[#0F766E] disabled:opacity-60"
                >
                  {applying ? "Submitting..." : "Apply now"}
                </button>
              </form>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
