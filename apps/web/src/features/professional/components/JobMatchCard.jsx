import { Link } from "react-router-dom";
import {
  Banknote,
  Bookmark,
  Briefcase,
  Building2,
  Clock,
  Laptop,
  MapPin,
  Trash2,
} from "lucide-react";
import { formatSalaryRange } from "@/utils/formatCurrency";
import VerifiedBadge from "@/features/verification/components/VerifiedBadge.jsx";

function getCompanyInitials(name) {
  if (!name) return "TW";
  const words = name.trim().split(/\s+/);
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

export default function JobMatchCard({
  job,
  badge,
  rationale,
  statusBadge,
  linkState,
  isSaved = false,
  onToggleSave,
  bookmarkDisabled = false,
}) {
  const jobId = job.id ?? job.job_id;
  const isInactive = job.is_active === false;
  const isClickable = Boolean(jobId) && !isInactive;
  const canToggle = typeof onToggleSave === "function";
  const companyName = job.company_name || "Healthcare employer";
  const companyLogo = job.company_logo || job.logo_url || job.logo;
  const location = job.city || job.location || "Location not specified";
  const workType = job.work_type || null;
  const workMode = job.work_mode || null;
  const salary = formatSalaryRange(job.salary_min, job.salary_max);
  const summary = job.summary || job.short_description || job.description;
  const postedLabel = formatRelativeDate(job.created_at || job.posted_at);

  return (
    <article
      className={`group relative overflow-hidden rounded-xl border p-5 transition duration-300 ease-out sm:p-6 ${
        isInactive
          ? "border-slate-200 bg-slate-50 opacity-85"
          : "border-[#DCEAE8] bg-white hover:border-[#18A999]/60 hover:bg-[#EBF7F5]"
      } ${isClickable ? "cursor-pointer focus-within:ring-2 focus-within:ring-[#18A999]" : ""}`}
    >
      {/* Bookmark / Remove: z-10 keeps it above the full-card link */}
      {canToggle &&
        (isInactive ? (
          <button
            type="button"
            disabled={bookmarkDisabled}
            onClick={() => onToggleSave(job)}
            aria-label="Remove inactive saved job"
            className="absolute right-4 top-4 z-10 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:pointer-events-none disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
        ) : (
          <button
            type="button"
            disabled={bookmarkDisabled}
            onClick={() => onToggleSave(job)}
            aria-pressed={Boolean(isSaved)}
            aria-label={isSaved ? "Remove from saved jobs" : "Save job"}
            title={isSaved ? "Saved" : "Save opportunity"}
            className={`absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg border bg-white transition-all duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-40 ${
              isSaved
                ? "border-[#18A999] text-[#0F6E64]"
                : "border-[#DCEAE8] text-slate-500 hover:border-[#18A999] hover:text-[#0F766E]"
            }`}
          >
            <Bookmark
              className="h-4 w-4"
              fill={isSaved ? "currentColor" : "none"}
            />
          </button>
        ))}

      <div className="flex min-w-0 items-start gap-4">
        {/* Organization logo or initials */}
        <div className="flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DCEAE8] bg-white text-[#142D4E]">
          {companyLogo ? (
            <img
              src={companyLogo}
              alt={`${companyName} logo`}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-sm font-extrabold tracking-tight text-[#0F6E64]">
              {getCompanyInitials(companyName)}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          {/* Right padding keeps the top lines clear of the button */}
          <div className={canToggle ? (isInactive ? "pr-24" : "pr-11") : ""}>
            {(badge || statusBadge || isInactive) && (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {badge}
                {isInactive && (
                  <span className="inline-flex items-center rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                    No longer active
                  </span>
                )}
                {statusBadge}
              </div>
            )}

            <h3 className="text-base font-extrabold leading-snug text-[#142D4E] sm:text-lg">
              {isClickable ? (
                // The ::after layer stretches this link over the whole card
                <Link
                  to={`/jobs/${jobId}`}
                  state={linkState}
                  className="transition-colors duration-300 after:absolute after:inset-0 focus:outline-none group-hover:text-[#0F766E]"
                >
                  {job.title}
                </Link>
              ) : (
                job.title
              )}
            </h3>

            {/* Employer, location, posted date */}
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-slate-600 sm:text-sm">
              <span className="inline-flex items-center gap-1.5 text-[#142D4E]/90">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
                {companyName}
              </span>
              <VerifiedBadge
                status={job.verification_status}
                variant="employer"
              />
              <span className="text-slate-300" aria-hidden="true">
                •
              </span>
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

          {rationale && (
            <div className="mt-2.5 rounded-lg border border-[#18A999]/25 bg-white px-3 py-2 text-xs text-[#142D4E]">
              {rationale}
            </div>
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
    </article>
  );
}
