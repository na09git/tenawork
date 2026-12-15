import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { motion, MotionConfig } from "framer-motion";
import {
  ArrowLeft,
  Banknote,
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  Laptop,
  Loader2,
  MapPin,
} from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import VerifiedBadge from "@/features/verification/components/VerifiedBadge.jsx";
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
const CARD = "rounded-2xl border border-[#E7EFF7] bg-white";
const PRIMARY =
  "flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] text-sm font-bold text-white transition hover:bg-[#142D4E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#142D4E] disabled:pointer-events-none disabled:opacity-60";

const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

function TagSection({ title, items }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-sm font-bold text-[#142D4E]">{title}</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => (
          <li
            key={item}
            className="rounded-full bg-[#F5F8FC] px-3 py-1.5 text-xs font-semibold text-[#243247]"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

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
        if (active)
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
    if (isVisitor) return redirectToAuth(false);
    if (!isEmployee || submittingRef.current || existingApp || appliedStatus)
      return;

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
    if (isVisitor) return redirectToAuth(false);
    if (!isEmployee || !job) return;
    const result = await savedJobsHook.toggleSave(job);
    if (result?.authRequired) redirectToAuth(true);
  }

  const { job, loading, error, notFound } = jobState;
  const effectiveStatus = isEmployee
    ? existingApp?.status || appliedStatus
    : null;
  const isJobSaved = isEmployee ? savedJobsHook.isSaved(id) : false;
  const isBookmarkDisabled = isEmployee
    ? !savedJobsHook.canToggle || Boolean(savedJobsHook.pendingIds[String(id)])
    : false;

  const company = job?.company_name || "Healthcare employer";
  const place = job?.city || job?.location || "Location not specified";
  const area =
    job?.city &&
    job?.location &&
    job.city.toLowerCase() !== job.location.toLowerCase()
      ? job.location
      : "";
  const facts = job
    ? [
        {
          icon: Banknote,
          label: "Salary",
          value: formatSalaryRange(job.salary_min, job.salary_max),
        },
        { icon: Briefcase, label: "Employment type", value: job.work_type },
        { icon: Laptop, label: "Work mode", value: job.work_mode },
        { icon: Building2, label: "Institution", value: job.institution_type },
      ].filter((fact) => fact.value)
    : [];
  const languages = Array.isArray(job?.languages) ? job.languages : [];
  const priorities = Array.isArray(job?.health_priorities)
    ? job.health_priorities
    : [];
  const culture = job?.culture ? [job.culture] : [];

  function renderApply() {
    if (isEmployer) {
      return (
        <div className="mt-4 rounded-lg bg-[#F5F8FC] p-4 text-sm text-[#142D4E]">
          <p className="font-bold">Only professionals can apply to jobs.</p>
          <p className="mt-1 text-xs text-slate-500">
            Applications are open to healthcare professional accounts.
          </p>
        </div>
      );
    }
    if (isVisitor) {
      return (
        <div className="mt-3 space-y-4">
          <p className="text-sm leading-relaxed text-slate-600">
            Sign in or create a professional account to apply for this role.
          </p>
          <button
            type="button"
            onClick={() => redirectToAuth(false)}
            className={PRIMARY}
          >
            Apply now
          </button>
        </div>
      );
    }
    if (effectiveStatus) {
      return (
        <div
          role="status"
          className="mt-4 flex items-start gap-3 rounded-lg bg-[#DDF5F0] p-4 text-sm text-[#0F6E64]"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Status: {effectiveStatus}</p>
            <p className="mt-0.5 text-xs">
              {alreadyAppliedNotice
                ? "You have already applied to this job."
                : "Your application has been submitted."}
            </p>
            <Link
              to="/pro/applications"
              className="mt-2 inline-block text-xs font-bold underline"
            >
              View your applications
            </Link>
          </div>
        </div>
      );
    }
    return (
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
            className="mb-1.5 block text-sm font-semibold text-[#142D4E]"
          >
            Cover letter{" "}
            <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea
            id="apply-cover-letter"
            rows={6}
            maxLength={MAX_COVER_LETTER}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder="Briefly highlight your relevant clinical experience"
            disabled={applying}
            className="w-full resize-y rounded-lg border border-slate-300 bg-white p-3 text-sm text-[#243247] transition focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
          />
          <p className="mt-1 text-right text-xs tabular-nums text-slate-400">
            {coverLetter.length}/{MAX_COVER_LETTER}
          </p>
        </div>
        <button type="submit" disabled={applying} className={PRIMARY}>
          {applying && <Loader2 className="h-4 w-4 animate-spin" />}
          {applying ? "Submitting..." : "Submit application"}
        </button>
      </form>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto max-w-7xl space-y-5">
        <Link
          to={backTo}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F766E] hover:underline"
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
              className="inline-flex rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white"
            >
              Browse active jobs
            </Link>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start"
          >
            <article className="space-y-5">
              {/* Header */}
              <header className={`${CARD} p-5 sm:p-7`}>
                <div className="flex flex-wrap items-start gap-4">
                  <span
                    aria-hidden="true"
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F5] text-base font-extrabold text-[#0F766E]"
                  >
                    {initials(company)}
                  </span>
                  <div className="min-w-0 flex-1 basis-52">
                    <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-[#142D4E] sm:text-3xl">
                      {job.title}
                    </h1>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold text-slate-600">
                        {company}
                      </p>
                      <VerifiedBadge
                        status={job.verification_status}
                        variant="employer"
                      />
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                      <MapPin className="h-4 w-4 shrink-0 text-[#18A999]" />
                      {place}
                      {area && ` (${area})`}
                    </p>
                  </div>
                  {(isEmployee || isVisitor) && (
                    <button
                      type="button"
                      disabled={isBookmarkDisabled}
                      onClick={handleToggleSave}
                      aria-pressed={isJobSaved}
                      className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-40 ${
                        isJobSaved
                          ? "border-[#18A999] bg-[#E6F7F5] text-[#0F766E]"
                          : "border-[#E7EFF7] text-[#142D4E] hover:border-[#18A999]"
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

                {/* Key facts */}
                <dl className="mt-6 grid gap-3 sm:grid-cols-2">
                  {facts.map(({ icon: Icon, label, value }) => (
                    <div
                      key={label}
                      className="flex items-center gap-3 rounded-xl bg-[#F5F8FC] p-3.5"
                    >
                      <Icon className="h-5 w-5 shrink-0 text-[#0F766E]" />
                      <div>
                        <dt className="text-xs text-slate-500">{label}</dt>
                        <dd className="text-sm font-bold text-[#142D4E]">
                          {value}
                        </dd>
                      </div>
                    </div>
                  ))}
                </dl>
              </header>

              {isEmployee && savedJobsHook.error && (
                <ErrorBanner
                  message={`Saved status unavailable: ${savedJobsHook.error}`}
                  onRetry={savedJobsHook.retry}
                />
              )}

              <section className={`${CARD} p-5 sm:p-7`}>
                <h2 className="text-lg font-extrabold text-[#142D4E]">
                  Role overview
                </h2>
                <p className="mt-3 max-w-prose whitespace-pre-line text-[15px] leading-7 text-[#243247]">
                  {job.description || "No description provided."}
                </p>
              </section>

              {(languages.length > 0 ||
                priorities.length > 0 ||
                culture.length > 0) && (
                <section className={`${CARD} space-y-5 p-5 sm:p-7`}>
                  <TagSection title="Languages" items={languages} />
                  <TagSection title="Care priorities" items={priorities} />
                  <TagSection title="Team culture" items={culture} />
                </section>
              )}
            </article>

            <aside
              id="apply"
              className={`${CARD} scroll-mt-20 p-5 shadow-[0_12px_32px_rgba(20,45,78,0.08)] sm:p-6 lg:sticky lg:top-20`}
            >
              <h2 className="text-lg font-extrabold text-[#142D4E]">
                Apply for this role
              </h2>
              {renderApply()}
            </aside>

            {/* Mobile shortcut to the apply section */}
            {!isEmployer && !effectiveStatus && (
              <div className="sticky bottom-3 lg:hidden">
                <a href="#apply" className={`${PRIMARY} shadow-lg`}>
                  Apply for this role
                </a>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </MotionConfig>
  );
}
