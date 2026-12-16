import { useCallback, useEffect, useRef, useState } from "react";
import { buildMatchReasons } from "@/features/professional/components/MatchRationaleBox.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import { getEmployerMatches } from "@/services/matchingService.js";

const REASON_FIELDS = [
  { key: "license", label: "License" },
  { key: "specialty", label: "Specialty" },
  { key: "experience", label: "Experience" },
  { key: "location", label: "Location" },
];

function extractMatchList(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  if (Array.isArray(payload.matches)) return payload.matches;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

export function extractCandidateMatchReasons(candidate) {
  if (!candidate || typeof candidate !== "object") return [];

  const reasons = [];
  const rawReasons =
    candidate.match_reasons ?? candidate.matchReasons ?? candidate.reasons;

  if (Array.isArray(rawReasons)) {
    for (const item of rawReasons) {
      if (typeof item === "string" && item.trim()) {
        reasons.push(item.trim());
      }
    }
  } else if (rawReasons && typeof rawReasons === "object") {
    for (const { key, label } of REASON_FIELDS) {
      const val = rawReasons[key];
      if (typeof val === "string" && val.trim()) {
        reasons.push(`${label}: ${val.trim()}`);
      }
    }
  }

  // Fallback/supplement from real backend score breakdown without inventing scores
  const breakdownReasons = buildMatchReasons(candidate.breakdown, candidate.weights);
  for (const reason of breakdownReasons) {
    if (!reasons.includes(reason)) {
      reasons.push(reason);
    }
  }

  return reasons;
}

export function normalizeCandidateMatch(item = {}) {
  const id = String(
    item.candidate_id ?? item.candidateId ?? item.user_id ?? item.id ?? "",
  );
  const rawScore = item.score;
  const parsedScore =
    rawScore !== null && rawScore !== undefined && rawScore !== ""
      ? Number(rawScore)
      : null;

  return {
    id,
    candidateId: id,
    userId: String(item.user_id ?? id),
    name: item.name || "Healthcare Professional",
    hasApplied: Boolean(item.has_applied ?? item.hasApplied),
    // Email is only present when the backend includes it (applied candidates)
    email: item.email ?? null,
    profession: item.profession ?? null,
    clinicalSpecialty:
      item.clinical_specialty ?? item.clinicalSpecialty ?? null,
    highestQualification:
      item.highest_qualification ?? item.highestQualification ?? null,
    yearsExperience:
      item.years_experience !== null && item.years_experience !== undefined
        ? Number(item.years_experience)
        : null,
    location: item.location ?? null,
    willingToRelocate: Boolean(
      item.willing_to_relocate ?? item.willingToRelocate,
    ),
    workType: item.work_type ?? item.workType ?? null,
    preferredShifts: item.preferred_shifts ?? item.preferredShifts ?? null,
    workMode: item.work_mode ?? item.workMode ?? null,
    institutionType: item.institution_type ?? item.institutionType ?? null,
    salaryMin:
      item.salary_min !== null && item.salary_min !== undefined
        ? Number(item.salary_min)
        : null,
    salaryMax:
      item.salary_max !== null && item.salary_max !== undefined
        ? Number(item.salary_max)
        : null,
    languages: Array.isArray(item.languages) ? item.languages : [],
    culture: item.culture ?? null,
    healthPriorities: Array.isArray(item.health_priorities)
      ? item.health_priorities
      : Array.isArray(item.healthPriorities)
        ? item.healthPriorities
        : [],
    bio: item.bio ?? null,
    verificationStatus:
      item.verification_status ?? item.verificationStatus ?? "unverified",
    score:
      parsedScore !== null && !Number.isNaN(parsedScore)
        ? Math.round(parsedScore)
        : null,
    breakdown:
      item.breakdown && typeof item.breakdown === "object"
        ? item.breakdown
        : null,
    matchReasons: extractCandidateMatchReasons(item),
    matchSummary:
      typeof item.match_summary === "string"
        ? item.match_summary
        : typeof item.summary === "string"
          ? item.summary
          : null,
  };
}

export function useCandidateMatches(jobId) {
  const [state, setState] = useState(() => ({
    candidates: [],
    loading: Boolean(jobId),
    error: null,
  }));
  const [attempt, setAttempt] = useState(0);
  const requestIdRef = useRef(0);

  useEffect(() => {
    requestIdRef.current += 1;
    const currentRequestId = requestIdRef.current;

    if (!jobId) {
      setState({ candidates: [], loading: false, error: null });
      return;
    }

    let active = true;
    setState({ candidates: [], loading: true, error: null });

    getEmployerMatches({ jobId })
      .then((res) => {
        if (!active || requestIdRef.current !== currentRequestId) return;
        const rawList = extractMatchList(res);
        const candidates = rawList.slice(0, 10).map(normalizeCandidateMatch);
        setState({ candidates, loading: false, error: null });
      })
      .catch((err) => {
        if (!active || requestIdRef.current !== currentRequestId) return;
        setState({
          candidates: [],
          loading: false,
          error: getErrorMessage(err) || "Could not load candidate matches.",
        });
      });

    return () => {
      active = false;
    };
  }, [jobId, attempt]);

  const refetch = useCallback(() => {
    if (!jobId) return;
    setAttempt((n) => n + 1);
  }, [jobId]);

  return {
    candidates: state.candidates,
    loading: state.loading,
    error: state.error,
    refetch,
  };
}

export default useCandidateMatches;
