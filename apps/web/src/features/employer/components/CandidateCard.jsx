import { Link } from "react-router-dom";
import { Briefcase, Mail, MapPin, MessageSquare, Sparkle, Stethoscope } from "lucide-react";
import VerifiedBadge from "@/features/verification/components/VerifiedBadge.jsx";

export function buildCandidateContactUrl(candidateId, candidateName, jobId) {
  const params = new URLSearchParams();
  if (candidateId) params.set("candidateId", String(candidateId));
  if (candidateName) params.set("name", String(candidateName));
  if (jobId) params.set("jobId", String(jobId));
  const qs = params.toString();
  return `/employer/messages${qs ? `?${qs}` : ""}`;
}

export default function CandidateCard({
  candidate,
  rank,
  jobId,
  fromUrl = "/employer/matches",
  onViewProfile,
}) {
  const profileId = candidate.userId || candidate.candidateId || candidate.id;
  const rankLabel = String(rank).padStart(2, "0");
  const titleParts = [candidate.profession, candidate.highestQualification].filter(
    Boolean,
  );
  const experienceText =
    candidate.yearsExperience !== null &&
    candidate.yearsExperience !== undefined
      ? `${candidate.yearsExperience} ${candidate.yearsExperience === 1 ? "year" : "years"} experience`
      : null;

  const isTopRank = rank === 1;

  return (
    <article className="flex flex-col rounded-xl border border-[#E7EFF7] bg-white p-5">
      {/* Header: Rank, Name, Qualification/Profession, Applied + Score */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-label={`Rank ${rank}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F0F7] text-xs font-extrabold text-[#142D4E]"
          >
            {rankLabel}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold text-[#142D4E]">
              <Link
                to={`/employer/candidates/${profileId}`}
                state={{
                  matchContext: {
                    score: candidate.score,
                    matchReasons: candidate.matchReasons,
                  },
                  jobId,
                  from: fromUrl,
                }}
                className="hover:text-[#0F766E] hover:underline"
              >
                {candidate.name}
              </Link>
            </h2>
            {titleParts.length > 0 && (
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {titleParts.join(", ")}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <VerifiedBadge
            status={candidate.verificationStatus ?? candidate.verification_status}
            variant="professional"
          />
          {candidate.hasApplied && (
            <span className="rounded-md bg-[#E8F0F7] px-2.5 py-1 text-xs font-bold text-[#142D4E]">
              Applied
            </span>
          )}
          {candidate.score !== null && candidate.score !== undefined && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#DDF5F0] px-2.5 py-1 text-xs font-bold text-[#0F6E64]">
              <Sparkle className="h-3 w-3" aria-hidden="true" />
              {candidate.score}% match
            </span>
          )}
        </div>
      </div>

      {/* Candidate facts from API */}
      <dl className="mt-4 space-y-1.5 text-xs text-[#243247]">
        {candidate.clinicalSpecialty && (
          <div className="flex items-center gap-2">
            <dt className="sr-only">Specialty</dt>
            <Stethoscope
              className="h-3.5 w-3.5 shrink-0 text-[#18A999]"
              aria-hidden="true"
            />
            <dd className="font-semibold">{candidate.clinicalSpecialty}</dd>
          </div>
        )}

        {experienceText && (
          <div className="flex items-center gap-2">
            <dt className="sr-only">Experience</dt>
            <Briefcase
              className="h-3.5 w-3.5 shrink-0 text-[#18A999]"
              aria-hidden="true"
            />
            <dd>{experienceText}</dd>
          </div>
        )}

        {candidate.location && (
          <div className="flex items-center gap-2">
            <dt className="sr-only">Location</dt>
            <MapPin
              className="h-3.5 w-3.5 shrink-0 text-[#18A999]"
              aria-hidden="true"
            />
            <dd>
              {candidate.location}
              {candidate.willingToRelocate ? " · Open to relocate" : ""}
            </dd>
          </div>
        )}

        {candidate.languages.length > 0 && (
          <div className="text-slate-500">
            <dt className="inline font-semibold text-[#142D4E]">Languages: </dt>
            <dd className="inline">{candidate.languages.join(" · ")}</dd>
          </div>
        )}

        {candidate.email && (
          <div className="flex items-center gap-2 pt-0.5 text-[#0F766E]">
            <dt className="sr-only">Email</dt>
            <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <dd className="truncate font-semibold">{candidate.email}</dd>
          </div>
        )}
      </dl>

      {/* Match reasons box */}
      <div
        className={`mt-4 rounded-lg p-3 ${
          isTopRank ? "bg-[#DDF5F0]/70" : "bg-[#F5F8FC]"
        }`}
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F6E64]">
          Why this matches
        </p>
        {candidate.matchReasons.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {candidate.matchReasons.map((reason) => (
              <li
                key={reason}
                className="rounded-md border border-[#E7EFF7] bg-white px-2 py-1 text-xs font-medium text-[#243247]"
              >
                {reason}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-xs text-slate-500">
            No matching preference breakdown returned for this role.
          </p>
        )}
      </div>

      {/* Footer CTA */}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {typeof onViewProfile === "function" && (
          <button
            type="button"
            onClick={(e) => onViewProfile(candidate, e.currentTarget)}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E7EFF7] bg-white px-4 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999]"
          >
            View profile
          </button>
        )}
        <Link
          to={`/employer/candidates/${profileId}`}
          state={{
            matchContext: {
              score: candidate.score,
              matchReasons: candidate.matchReasons,
            },
            jobId,
            from: fromUrl,
          }}
          className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E7EFF7] bg-white px-4 text-xs font-bold text-[#0F766E] transition hover:border-[#18A999]"
        >
          {typeof onViewProfile === "function" ? "Full page" : "View profile"}
        </Link>
        {profileId && (
          <Link
            to={buildCandidateContactUrl(profileId, candidate.name, jobId)}
            className="ml-auto inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#142D4E] px-4 text-xs font-bold text-white transition hover:bg-[#0F766E]"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Contact
          </Link>
        )}
      </div>
    </article>
  );
}
