import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  MapPin,
  UserSquare2,
  GraduationCap,
  Briefcase,
  Sparkles,
  AlertTriangle,
  ChevronRight,
} from "lucide-react";
import { getEmployerMatches } from "@/services/matchService";
import { getJobApplicants } from "@/services/applicationService";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/badge/Badge";

// Normalizes a match score to a 0-100 percentage regardless of the scale
// the API happens to send it in:
//  - 0 to 1      -> fraction, e.g. 0.85 -> 85%
//  - 1 to 10     -> rating out of 10, e.g. 5.5 -> 55%
//  - 10 to 100   -> already a percentage, e.g. 82 -> 82%
//  - anything else -> clamped to 0-100 as a last resort
const normalizeToPercentage = (raw) => {
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value <= 1) return Math.round(value * 100);
  if (value <= 10) return Math.round(value * 10);
  return Math.min(100, Math.round(value));
};

const ScoreBadge = ({ score }) => {
  const percentage = normalizeToPercentage(score);
  let colorClass = "bg-green-100 text-green-700";

  if (percentage < 60) {
    colorClass = "bg-rose-100 text-rose-700";
  } else if (percentage < 80) {
    colorClass = "bg-amber-100 text-amber-700";
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${colorClass}`}
      aria-label={`${percentage} percent match`}
    >
      <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{percentage}%</span>
    </div>
  );
};

const getDisplayName = (candidate) =>
  candidate.name && candidate.name !== "Unknown applicant"
    ? candidate.name
    : candidate.email?.split("@")[0] || "Professional";

const SkeletonRow = () => (
  <tr className="border-b border-slate-100">
    <td className="px-6 py-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-slate-200" />
        <div className="space-y-1.5">
          <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200" />
          <div className="h-3 w-20 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
    </td>
    <td className="px-4 py-4">
      <div className="h-5 w-14 animate-pulse rounded-full bg-slate-200" />
    </td>
    <td className="px-4 py-4">
      <div className="h-3.5 w-28 animate-pulse rounded bg-slate-100" />
    </td>
    <td className="px-4 py-4">
      <div className="h-3.5 w-24 animate-pulse rounded bg-slate-100" />
    </td>
    <td className="px-4 py-4">
      <div className="flex gap-1.5">
        <div className="h-5 w-14 animate-pulse rounded-full bg-slate-100" />
        <div className="h-5 w-14 animate-pulse rounded-full bg-slate-100" />
      </div>
    </td>
    <td className="px-6 py-4">
      <div className="ml-auto h-8 w-40 animate-pulse rounded-lg bg-slate-100" />
    </td>
  </tr>
);

const SkeletonListItem = () => (
  <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-4 last:border-0">
    <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-slate-200" />
    <div className="flex-1 space-y-1.5">
      <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200" />
      <div className="h-3 w-24 animate-pulse rounded bg-slate-100" />
    </div>
    <div className="h-5 w-14 shrink-0 animate-pulse rounded-full bg-slate-200" />
  </div>
);

export default function CandidateResultsPage() {
  const [searchParams] = useSearchParams();
  const jobId = searchParams.get("jobId");
  const isApplicant = Boolean(jobId);

  const [candidates, setCandidates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const fetchCandidates = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = isApplicant
          ? await getJobApplicants(jobId)
          : await getEmployerMatches({});
        if (isMounted) setCandidates(data);
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.error ||
              (isApplicant
                ? "Failed to load job applicants."
                : "Failed to load candidate matches."),
          );
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchCandidates();
    return () => {
      isMounted = false;
    };
  }, [jobId, isApplicant]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Page header */}
      <div className="flex flex-col gap-1 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {isApplicant ? "Job Applicants" : "Top Candidates"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 sm:text-base">
            {isApplicant
              ? "Professionals who have applied to your job posting."
              : "AI-recommended healthcare professionals that match your requirements."}
          </p>
        </div>
        {!isLoading && !error && candidates.length > 0 && (
          <span className="text-sm font-medium text-slate-400">
            {candidates.length} {candidates.length === 1 ? "result" : "results"}
          </span>
        )}
      </div>

      {/* Error state */}
      {!isLoading && error && (
        <div className="flex flex-col items-center rounded-2xl border border-rose-200 bg-rose-50 px-6 py-12 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100">
            <AlertTriangle
              className="h-6 w-6 text-rose-600"
              aria-hidden="true"
            />
          </div>
          <h3 className="text-lg font-semibold text-rose-900">
            Something went wrong
          </h3>
          <p className="mt-1.5 max-w-sm text-sm text-rose-600">{error}</p>
          <Button
            onClick={() => window.location.reload()}
            className="mt-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2"
            variant="outline"
          >
            Try again
          </Button>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && candidates.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
            <UserSquare2
              className="h-7 w-7 text-slate-400"
              aria-hidden="true"
            />
          </div>
          <h3 className="text-lg font-semibold text-slate-900">
            {isApplicant ? "No applicants yet" : "No candidates found"}
          </h3>
          <p className="mt-1.5 max-w-sm text-sm text-slate-500">
            {isApplicant
              ? "No one has applied to this job yet. Check back later."
              : "We couldn't find any professionals matching your criteria right now."}
          </p>
        </div>
      )}

      {/* Results table (desktop) / list (mobile) */}
      {(isLoading || candidates.length > 0) && !error && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60">
                  <th
                    scope="col"
                    className="px-6 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Candidate
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    {isApplicant ? "Status" : "Match"}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Location
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Institution
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Focus areas
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <SkeletonRow key={i} />
                    ))
                  : candidates.map((candidate, idx) => {
                      const targetId =
                        candidate.professionalId ||
                        candidate.user_id ||
                        candidate.id;
                      const displayName = getDisplayName(candidate);
                      const extraTags = Math.max(
                        (candidate.health_priorities?.length || 0) - 2,
                        0,
                      );

                      return (
                        <motion.tr
                          key={candidate.user_id || candidate.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{
                            delay: Math.min(idx * 0.04, 0.24),
                            duration: 0.25,
                          }}
                          className="group border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                                <UserSquare2
                                  className="h-5 w-5"
                                  aria-hidden="true"
                                />
                              </div>
                              <div className="min-w-0">
                                <div
                                  className="truncate text-sm font-semibold text-slate-900"
                                  title={displayName}
                                >
                                  {displayName}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {isApplicant && candidate.dateApplied
                                    ? `Applied ${new Date(candidate.dateApplied).toLocaleDateString()}`
                                    : `Prefers ${candidate.work_type || "Any Type"}`}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-4">
                            {isApplicant ? (
                              <Badge variant="success" className="font-sans">
                                Applicant
                              </Badge>
                            ) : (
                              <ScoreBadge score={candidate.score} />
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-1.5 text-sm text-slate-600">
                              <MapPin
                                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {candidate.location || "Flexible"}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-1.5 text-sm text-slate-600">
                              <Briefcase
                                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {candidate.institution_type || "Any"}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            {candidate.health_priorities?.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {candidate.health_priorities
                                  .slice(0, 2)
                                  .map((tag) => (
                                    <Badge
                                      key={tag}
                                      variant="default"
                                      className="whitespace-nowrap bg-slate-100 text-xs font-normal text-slate-600"
                                    >
                                      {tag}
                                    </Badge>
                                  ))}
                                {extraTags > 0 && (
                                  <span className="text-xs font-medium text-slate-400">
                                    +{extraTags}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-sm text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex justify-end gap-2">
                              <Link
                                to={`/dashboard/candidates/${targetId}`}
                                state={{ candidate }}
                              >
                                <Button
                                  variant="outline"
                                  className="h-8 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2"
                                >
                                  View
                                </Button>
                              </Link>
                              <Link
                                to={`/dashboard/candidates/${targetId}?contact=true`}
                                state={{ candidate }}
                              >
                                <Button className="h-8 bg-indigo-600 px-3 text-sm hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2">
                                  Contact
                                </Button>
                              </Link>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
              </tbody>
            </table>
          </div>

          {/* Mobile list */}
          <div className="divide-y divide-slate-100 md:hidden">
            {isLoading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <SkeletonListItem key={i} />
                ))
              : candidates.map((candidate, idx) => {
                  const targetId =
                    candidate.professionalId ||
                    candidate.user_id ||
                    candidate.id;
                  const displayName = getDisplayName(candidate);

                  return (
                    <motion.div
                      key={candidate.user_id || candidate.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        delay: Math.min(idx * 0.04, 0.24),
                        duration: 0.25,
                      }}
                    >
                      <Link
                        to={`/dashboard/candidates/${targetId}`}
                        state={{ candidate }}
                        className="flex items-center gap-3 px-4 py-4 transition-colors active:bg-slate-50"
                      >
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                          <UserSquare2 className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-slate-900">
                              {displayName}
                            </span>
                            {isApplicant ? (
                              <Badge
                                variant="success"
                                className="shrink-0 font-sans"
                              >
                                Applicant
                              </Badge>
                            ) : (
                              <ScoreBadge score={candidate.score} />
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                            <MapPin
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {candidate.location || "Location Flexible"}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="truncate">
                              {candidate.institution_type || "Any Institution"}
                            </span>
                          </div>
                        </div>
                        <ChevronRight
                          className="h-4 w-4 shrink-0 text-slate-300"
                          aria-hidden="true"
                        />
                      </Link>
                    </motion.div>
                  );
                })}
          </div>
        </div>
      )}
    </div>
  );
}
