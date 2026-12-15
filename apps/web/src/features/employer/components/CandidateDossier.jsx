import { Link } from "react-router-dom";
import {
  Award,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  Mail,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkle,
} from "lucide-react";
import { formatSalaryRange } from "@/utils/formatCurrency.js";
import VerifiedBadge from "@/features/verification/components/VerifiedBadge.jsx";
import { buildCandidateContactUrl } from "./CandidateCard.jsx";

function getInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "HP";
  return parts
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

export default function CandidateDossier({
  candidate,
  matchContext = null,
  jobId = null,
  compact = false,
}) {
  if (!candidate) return null;

  const profileId = candidate.user_id || candidate.candidate_id || candidate.id;
  const score = matchContext?.score ?? null;
  const matchReasons = Array.isArray(matchContext?.matchReasons)
    ? matchContext.matchReasons
    : [];

  const roleLine = [candidate.profession, candidate.clinical_specialty]
    .filter(Boolean)
    .join(" · ");

  const experienceText =
    candidate.years_experience !== null &&
    candidate.years_experience !== undefined
      ? `${candidate.years_experience} ${candidate.years_experience === 1 ? "year" : "years"} clinical experience`
      : null;

  const arrangementParts = [
    candidate.work_type,
    candidate.work_mode,
    candidate.preferred_shifts,
  ].filter(Boolean);

  const locationPref = candidate.location
    ? `${candidate.location} · ${
        candidate.willing_to_relocate ? "Open to relocate" : "Not relocating"
      }`
    : candidate.willing_to_relocate
      ? "Open to relocate"
      : null;

  const salaryText = formatSalaryRange(
    candidate.salary_min,
    candidate.salary_max,
  );

  return (
    <div className="space-y-5">
      {/* Header card */}
      <section className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#142D4E] text-sm font-extrabold text-white"
            >
              {getInitials(candidate.name)}
            </span>
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold text-[#142D4E] sm:text-2xl">
                {candidate.name}
              </h2>
              {roleLine && (
                <p className="mt-0.5 text-sm font-medium text-slate-600">
                  {roleLine}
                </p>
              )}
              {candidate.location && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin
                    className="h-3.5 w-3.5 text-[#18A999]"
                    aria-hidden="true"
                  />
                  {candidate.location}
                </p>
              )}
              {candidate.email && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{candidate.email}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <VerifiedBadge
              status={candidate.verification_status ?? candidate.verificationStatus}
              variant="professional"
              size="md"
            />
            {candidate.has_applied && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#E8F0F7] px-2.5 py-1 text-xs font-bold text-[#142D4E]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Applied
              </span>
            )}
            {score !== null && score !== undefined && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#DDF5F0] px-2.5 py-1 text-xs font-bold text-[#0F6E64]">
                <Sparkle className="h-3 w-3" aria-hidden="true" />
                {score}% match
              </span>
            )}
            {profileId && (
              <Link
                to={buildCandidateContactUrl(profileId, candidate.name, jobId)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#142D4E] px-4 text-xs font-bold text-white transition hover:bg-[#0F766E]"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                Contact
              </Link>
            )}
          </div>
        </div>

        {matchReasons.length > 0 && (
          <div className="mt-4 rounded-lg bg-[#DDF5F0]/70 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F6E64]">
              Match reasons for selected role
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {matchReasons.map((reason) => (
                <li
                  key={reason}
                  className="rounded-md border border-[#E7EFF7] bg-white px-2 py-1 text-xs font-medium text-[#243247]"
                >
                  {reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div
        className={
          compact
            ? "space-y-5"
            : "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
        }
      >
        <div className="space-y-5">
          {/* About */}
          <section className="rounded-xl border border-[#E7EFF7] bg-white p-5">
            <h3 className="text-base font-extrabold text-[#142D4E]">About</h3>
            <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-[#243247]">
              {candidate.bio
                ? candidate.bio
                : "No professional summary added."}
            </p>
          </section>

          {/* Experience & Credentials (DB fields only) */}
          <section className="rounded-xl border border-[#E7EFF7] bg-white p-5">
            <h3 className="text-base font-extrabold text-[#142D4E]">
              Experience &amp; credentials
            </h3>
            <ul className="mt-3 divide-y divide-[#E7EFF7]">
              {experienceText && (
                <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <Briefcase
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#142D4E]">
                      Clinical experience
                    </p>
                    <p className="text-xs text-slate-600">{experienceText}</p>
                  </div>
                </li>
              )}

              {candidate.highest_qualification && (
                <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <GraduationCap
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#142D4E]">
                      Highest qualification
                    </p>
                    <p className="text-xs text-slate-600">
                      {candidate.highest_qualification}
                    </p>
                  </div>
                </li>
              )}

              <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-bold text-[#142D4E]">
                    Professional license
                  </p>
                  <p className="text-xs text-slate-600">
                    {candidate.has_license
                      ? "License status reported by candidate (number redacted)"
                      : "Not reported"}
                  </p>
                </div>
              </li>

              {Array.isArray(candidate.certifications) &&
                candidate.certifications.length > 0 && (
                  <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <Award
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-bold text-[#142D4E]">
                        Certifications
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {candidate.certifications.map((cert) => (
                          <span
                            key={cert}
                            className="rounded-md bg-[#E8F0F7] px-2.5 py-0.5 text-xs font-semibold text-[#142D4E]"
                          >
                            {cert}
                          </span>
                        ))}
                      </div>
                    </div>
                  </li>
                )}
            </ul>
          </section>
        </div>

        {/* Right / Secondary Column: Languages + Work Preferences */}
        <div className="space-y-5">
          {Array.isArray(candidate.languages) &&
            candidate.languages.length > 0 && (
              <section className="rounded-xl border border-[#E7EFF7] bg-white p-5">
                <h3 className="text-base font-extrabold text-[#142D4E]">
                  Languages
                </h3>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {candidate.languages.map((lang) => (
                    <span
                      key={lang}
                      className="rounded-md bg-[#F5F8FC] px-2.5 py-1 text-xs font-semibold text-[#142D4E]"
                    >
                      {lang}
                    </span>
                  ))}
                </div>
              </section>
            )}

          <section className="rounded-xl border border-[#E7EFF7] bg-white p-5">
            <h3 className="text-base font-extrabold text-[#142D4E]">
              Work preferences
            </h3>
            <dl className="mt-3 divide-y divide-[#E7EFF7] text-sm">
              {arrangementParts.length > 0 && (
                <div className="py-2.5 first:pt-0 last:pb-0">
                  <dt className="text-xs text-slate-500">Work arrangement</dt>
                  <dd className="mt-0.5 font-bold text-[#142D4E]">
                    {arrangementParts.join(" · ")}
                  </dd>
                </div>
              )}

              {locationPref && (
                <div className="py-2.5 first:pt-0 last:pb-0">
                  <dt className="text-xs text-slate-500">Location</dt>
                  <dd className="mt-0.5 font-bold text-[#142D4E]">
                    {locationPref}
                  </dd>
                </div>
              )}

              {candidate.institution_type && (
                <div className="py-2.5 first:pt-0 last:pb-0">
                  <dt className="text-xs text-slate-500">Institution type</dt>
                  <dd className="mt-0.5 font-bold text-[#142D4E]">
                    {candidate.institution_type}
                  </dd>
                </div>
              )}

              {salaryText !== "Salary not listed" && (
                <div className="py-2.5 first:pt-0 last:pb-0">
                  <dt className="text-xs text-slate-500">
                    Monthly salary expectation
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#142D4E]">
                    {salaryText}
                  </dd>
                </div>
              )}

              {candidate.culture && (
                <div className="py-2.5 first:pt-0 last:pb-0">
                  <dt className="text-xs text-slate-500">Team culture</dt>
                  <dd className="mt-0.5 font-bold text-[#142D4E]">
                    {candidate.culture}
                  </dd>
                </div>
              )}

              {Array.isArray(candidate.health_priorities) &&
                candidate.health_priorities.length > 0 && (
                  <div className="py-2.5 first:pt-0 last:pb-0">
                    <dt className="text-xs text-slate-500">Care priorities</dt>
                    <dd className="mt-0.5 font-bold text-[#142D4E]">
                      {candidate.health_priorities.join(", ")}
                    </dd>
                  </div>
                )}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
