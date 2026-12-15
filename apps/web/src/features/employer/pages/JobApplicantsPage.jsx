import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import {
  ArrowLeft,
  Briefcase,
  Clock,
  FileText,
  Laptop,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkle,
  Stethoscope,
  Users,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { formatShortDate } from "@/features/professional/constants/applicationStatus.js";
import VerifiedBadge from "@/features/verification/components/VerifiedBadge.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import { updateApplicationStatus } from "@/services/applicationService.js";
import { getJobApplicants, getMyJobById } from "@/services/jobService.js";
import { buildCandidateContactUrl } from "../components/CandidateCard.jsx";
import CandidateDossierDrawer from "../components/CandidateDossierDrawer.jsx";

export const STATUS_FILTER_TABS = [
  { value: "ALL", label: "All" },
  { value: "REVIEWING", label: "Reviewing" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "REJECTED", label: "Rejected" },
];

export const EMPLOYER_STATUS_OPTIONS = [
  { value: "REVIEWING", label: "Under Review" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "REJECTED", label: "Rejected" },
];

const BADGE_STYLES = {
  PENDING: "bg-slate-100 text-slate-700",
  REVIEWING: "bg-[#E8F0F7] text-[#142D4E]",
  SHORTLISTED: "bg-[#DDF5F0] text-[#0F6E64]",
  ACCEPTED: "bg-[#18A999]/15 text-[#0F6E64] border border-[#18A999]/30",
  REJECTED: "bg-red-50 text-red-700",
};

const DISPLAY_STATUS_LABELS = {
  PENDING: "Applied",
  REVIEWING: "Under Review",
  SHORTLISTED: "Shortlisted",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
};

export function filterJobApplicants(
  applicants,
  { statusFilter = "ALL", keyword = "" } = {},
) {
  if (!Array.isArray(applicants)) return [];
  const q = keyword.trim().toLowerCase();

  return applicants.filter((app) => {
    const normalizedStatus = String(app.status || "PENDING").toUpperCase();
    if (statusFilter !== "ALL" && normalizedStatus !== statusFilter) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      app.name,
      app.headline,
      app.profession,
      app.clinical_specialty,
      app.email,
      app.location,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

function toFallbackDossier(app) {
  if (!app) return null;
  return {
    user_id: app.professionalId,
    candidate_id: app.professionalId,
    name: app.name,
    email: app.email,
    has_applied: true,
    profession: app.profession,
    clinical_specialty: app.clinical_specialty,
    highest_qualification: app.highest_qualification,
    years_experience: app.years_experience,
    location: app.location,
    willing_to_relocate: app.willing_to_relocate,
    work_type: app.work_type,
    preferred_shifts: app.preferred_shifts,
    work_mode: app.work_mode,
    institution_type: app.institution_type,
    salary_min: app.salary_min,
    salary_max: app.salary_max,
    languages: Array.isArray(app.languages) ? app.languages : [],
    health_priorities: Array.isArray(app.health_priorities)
      ? app.health_priorities
      : [],
    verification_status: app.verification_status || "unverified",
  };
}

export default function JobApplicantsPage() {
  const { id: jobId } = useParams();

  const [job, setJob] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusError, setStatusError] = useState(null);

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [keyword, setKeyword] = useState("");
  const [pendingIds, setPendingIds] = useState({});

  const [drawerApplicant, setDrawerApplicant] = useState(null);
  const drawerTriggerRef = useRef(null);

  const loadData = useCallback(async () => {
    if (!jobId) return;
    setLoading(true);
    setError(null);

    try {
      const [jobData, applicantRows] = await Promise.all([
        getMyJobById(jobId),
        getJobApplicants(jobId),
      ]);
      setJob(jobData || null);
      setApplicants(Array.isArray(applicantRows) ? applicantRows : []);
    } catch (err) {
      const code = err?.response?.status;
      setError(
        code === 404
          ? "Job posting not found."
          : code === 403
            ? "You are not authorized to view applicants for this job."
            : getErrorMessage(err) || "Could not load job applicants.",
      );
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const counts = useMemo(() => {
    const map = {
      ALL: applicants.length,
      REVIEWING: 0,
      SHORTLISTED: 0,
      ACCEPTED: 0,
      REJECTED: 0,
    };
    for (const app of applicants) {
      const key = String(app.status || "PENDING").toUpperCase();
      if (Object.prototype.hasOwnProperty.call(map, key)) {
        map[key] += 1;
      }
    }
    return map;
  }, [applicants]);

  const visibleApplicants = useMemo(
    () =>
      filterJobApplicants(applicants, {
        statusFilter,
        keyword,
      }),
    [applicants, statusFilter, keyword],
  );

  async function handleStatusChange(appId, nextStatus) {
    if (!nextStatus || pendingIds[appId]) return;
    const target = applicants.find((a) => String(a.id) === String(appId));
    if (!target || target.status === nextStatus) return;

    const snapshot = applicants;
    const optimisticTimestamp = new Date().toISOString();

    setStatusError(null);
    setPendingIds((prev) => ({ ...prev, [appId]: true }));

    // Optimistic update
    setApplicants((prev) =>
      prev.map((item) =>
        String(item.id) === String(appId)
          ? {
              ...item,
              status: nextStatus,
              updatedAt: optimisticTimestamp,
            }
          : item,
      ),
    );

    try {
      const updated = await updateApplicationStatus(appId, nextStatus);
      setApplicants((prev) =>
        prev.map((item) =>
          String(item.id) === String(appId)
            ? {
                ...item,
                status: updated?.status || nextStatus,
                updatedAt: updated?.updatedAt || optimisticTimestamp,
                statusHistory: Array.isArray(updated?.statusHistory)
                  ? updated.statusHistory
                  : item.statusHistory,
              }
            : item,
        ),
      );
    } catch (err) {
      // Roll back cleanly on failure
      setApplicants(snapshot);
      setStatusError(
        getErrorMessage(err) ||
          "Could not update applicant status. Changes were reverted.",
      );
    } finally {
      setPendingIds((prev) => {
        const next = { ...prev };
        delete next[appId];
        return next;
      });
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-8">
        <div>
          <Link
            to="/employer/jobs"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Job postings
          </Link>
        </div>

        {loading ? (
          <LoadingSkeleton count={3} />
        ) : error ? (
          <ErrorBanner message={error} onRetry={loadData} />
        ) : (
          <>
            {/* Job Context Header */}
            <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#DDF5F0]/70 px-2.5 py-0.5 text-xs font-extrabold text-[#0F6E64]">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {applicants.length}{" "}
                    {applicants.length === 1 ? "applicant" : "applicants"}
                  </span>
                </div>
                <h1 className="mt-2 truncate text-xl font-extrabold text-[#142D4E] sm:text-2xl">
                  {job?.title || "Job Applicants"}
                </h1>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 sm:text-sm">
                  {(job?.city || job?.location) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#18A999]" />
                      {job.city || job.location}
                    </span>
                  )}
                  {job?.work_type && <span>· {job.work_type}</span>}
                  {job?.work_mode && <span>· {job.work_mode}</span>}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {job?.is_active !== false && (
                  <Link
                    to={`/employer/matches?jobId=${encodeURIComponent(jobId)}`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] px-4 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E]"
                  >
                    <Sparkle className="h-3.5 w-3.5 text-[#18A999]" aria-hidden="true" />
                    AI Matches
                  </Link>
                )}
                <button
                  type="button"
                  onClick={loadData}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E7EFF7] bg-white px-4 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Refresh
                </button>
              </div>
            </header>

            {/* Filter Tabs & Search */}
            <section
              aria-label="Filter applicants"
              className="flex flex-col gap-3 rounded-2xl border border-[#E7EFF7] bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between"
            >
              <div
                role="tablist"
                aria-label="Applicant status filter"
                className="flex flex-wrap gap-1.5 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-1"
              >
                {STATUS_FILTER_TABS.map((tab) => {
                  const active = statusFilter === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(tab.value)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "bg-[#18A999] text-white"
                          : "text-slate-600 hover:text-[#142D4E]"
                      }`}
                    >
                      {tab.label} ({counts[tab.value] ?? 0})
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-72">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Search name, specialty, email..."
                  aria-label="Search applicants"
                  className="h-10 w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/70 pl-9 pr-3 text-xs font-medium text-[#142D4E] focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                />
              </div>
            </section>

            {statusError && <ErrorBanner message={statusError} />}

            {applicants.length === 0 ? (
              <EmptyState
                title="No applications yet"
                message="Professionals who apply to this role will appear here for review."
              />
            ) : visibleApplicants.length === 0 ? (
              <EmptyState
                title="No matching applicants"
                message="Try clearing your search or switching status filter tabs."
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("ALL");
                      setKeyword("");
                    }}
                    className="rounded-lg bg-[#142D4E] px-4 py-2 text-xs font-bold text-white"
                  >
                    Reset filters
                  </button>
                }
              />
            ) : (
              <ul className="space-y-4">
                {visibleApplicants.map((app) => {
                  const statusKey = String(app.status || "PENDING").toUpperCase();
                  const isUpdating = Boolean(pendingIds[app.id]);
                  const expText =
                    app.years_experience !== null &&
                    app.years_experience !== undefined
                      ? `${app.years_experience} ${app.years_experience === 1 ? "year" : "years"} exp`
                      : null;

                  return (
                    <motion.li
                      key={app.id}
                      layout
                      className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm transition hover:border-[#18A999]/50 sm:p-6"
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-extrabold text-[#142D4E] sm:text-lg">
                              {app.name}
                            </h2>
                            <VerifiedBadge
                              status={app.verification_status}
                              variant="professional"
                            />
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                BADGE_STYLES[statusKey] || BADGE_STYLES.PENDING
                              }`}
                            >
                              {DISPLAY_STATUS_LABELS[statusKey] || app.status}
                            </span>
                          </div>

                          {app.headline && (
                            <p className="flex items-center gap-1.5 text-sm font-semibold text-[#0F766E]">
                              <Stethoscope
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{app.headline}</span>
                            </p>
                          )}

                          <dl className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600">
                            {app.email && (
                              <div className="flex items-center gap-1.5 text-[#142D4E]">
                                <dt className="sr-only">Email</dt>
                                <Mail
                                  className="h-3.5 w-3.5 text-[#18A999]"
                                  aria-hidden="true"
                                />
                                <dd className="font-semibold">{app.email}</dd>
                              </div>
                            )}
                            {app.location && (
                              <div className="flex items-center gap-1.5">
                                <dt className="sr-only">Location</dt>
                                <MapPin
                                  className="h-3.5 w-3.5 text-[#18A999]"
                                  aria-hidden="true"
                                />
                                <dd>{app.location}</dd>
                              </div>
                            )}
                            {expText && (
                              <div className="flex items-center gap-1.5">
                                <dt className="sr-only">Experience</dt>
                                <Briefcase
                                  className="h-3.5 w-3.5 text-[#18A999]"
                                  aria-hidden="true"
                                />
                                <dd>{expText}</dd>
                              </div>
                            )}
                            {(app.work_type || app.work_mode) && (
                              <div className="flex items-center gap-1.5">
                                <dt className="sr-only">Work preference</dt>
                                <Laptop
                                  className="h-3.5 w-3.5 text-[#18A999]"
                                  aria-hidden="true"
                                />
                                <dd>
                                  {[app.work_type, app.work_mode]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </dd>
                              </div>
                            )}
                            {app.dateApplied && (
                              <div className="flex items-center gap-1.5 text-slate-500">
                                <dt className="sr-only">Applied date</dt>
                                <Clock
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <dd>
                                  Applied {formatShortDate(app.dateApplied)}
                                  {app.updatedAt &&
                                    app.updatedAt !== app.dateApplied &&
                                    ` · Updated ${formatShortDate(app.updatedAt)}`}
                                </dd>
                              </div>
                            )}
                          </dl>

                          {app.coverLetter && (
                            <div className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/70 p-3">
                              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                <FileText
                                  className="h-3 w-3 text-[#0F766E]"
                                  aria-hidden="true"
                                />
                                Cover letter
                              </p>
                              <p className="mt-1 whitespace-pre-line break-words text-xs leading-relaxed text-[#243247] sm:text-sm">
                                {app.coverLetter}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Status Selector & Actions */}
                        <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:w-64 lg:flex-col">
                          <div>
                            <label
                              htmlFor={`applicant-status-${app.id}`}
                              className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-slate-500"
                            >
                              Update Status
                            </label>
                            <div className="relative">
                              <select
                                id={`applicant-status-${app.id}`}
                                value={
                                  statusKey === "PENDING" ? "" : statusKey
                                }
                                disabled={isUpdating}
                                onChange={(e) =>
                                  handleStatusChange(app.id, e.target.value)
                                }
                                className="h-10 w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] px-3 text-xs font-bold text-[#142D4E] focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15 disabled:opacity-60"
                              >
                                {statusKey === "PENDING" && (
                                  <option value="" disabled>
                                    Applied (Select action...)
                                  </option>
                                )}
                                {EMPLOYER_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              {isUpdating && (
                                <Loader2
                                  className="absolute right-8 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#0F766E]"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                drawerTriggerRef.current = e.currentTarget;
                                setDrawerApplicant(app);
                              }}
                              className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-[#E7EFF7] bg-white px-3 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999]"
                            >
                              View profile
                            </button>

                            {app.professionalId && (
                              <Link
                                to={buildCandidateContactUrl(
                                  app.professionalId,
                                  app.name,
                                  jobId,
                                )}
                                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#142D4E] px-3 text-xs font-bold text-white transition hover:bg-[#0F766E]"
                              >
                                <MessageSquare
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Contact
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        <CandidateDossierDrawer
          open={Boolean(drawerApplicant)}
          candidateId={drawerApplicant?.professionalId || null}
          candidateName={drawerApplicant?.name || "Candidate profile"}
          jobId={jobId}
          fromUrl={`/employer/jobs/${jobId}/applications`}
          fallbackCandidate={toFallbackDossier(drawerApplicant)}
          onClose={() => setDrawerApplicant(null)}
          returnFocusRef={drawerTriggerRef}
        />
      </div>
    </MotionConfig>
  );
}
