// Mock data ONLY for employer endpoints that do not exist yet on the backend.
// TODO: Remove each mock helper as soon as its corresponding backend endpoint is added.
//
// Missing endpoint represented here:
// - GET /api/v1/employers/candidates/:id (Candidate Profile view — experience history,
//   education year, certifications, language proficiency levels, license status label)

export const MOCK_CANDIDATE_PROFILES = {
  // Placeholder structured fields matching expected GET /api/v1/employers/candidates/:id response.
  // Excludes sensitive license numbers and hides email unless has_applied is true.
  default: {
    id: null,
    name: "Healthcare Professional",
    profession: null,
    clinical_specialty: null,
    highest_qualification: null,
    years_experience: null,
    location: null,
    willing_to_relocate: false,
    bio: null,
    work_type: null,
    work_mode: null,
    preferred_shifts: null,
    institution_type: null,
    salary_min: null,
    salary_max: null,
    health_priorities: [],
    certifications: [],
    language_proficiencies: [],
    experience_history: [],
    education_details: null,
    license_status: "Candidate reported",
    has_applied: false,
  },
};

export function getMockCandidateProfileResponse(candidateId, fallbackCandidate = null) {
  const base = MOCK_CANDIDATE_PROFILES.default;
  const merged = fallbackCandidate
    ? {
        ...base,
        id: candidateId ?? fallbackCandidate.candidateId ?? fallbackCandidate.id,
        name: fallbackCandidate.name || base.name,
        profession: fallbackCandidate.profession ?? null,
        clinical_specialty: fallbackCandidate.clinicalSpecialty ?? null,
        highest_qualification: fallbackCandidate.highestQualification ?? null,
        years_experience: fallbackCandidate.yearsExperience ?? null,
        location: fallbackCandidate.location ?? null,
        willing_to_relocate: Boolean(fallbackCandidate.willingToRelocate),
        bio: fallbackCandidate.bio ?? null,
        work_type: fallbackCandidate.workType ?? null,
        work_mode: fallbackCandidate.workMode ?? null,
        preferred_shifts: fallbackCandidate.preferredShifts ?? null,
        institution_type: fallbackCandidate.institutionType ?? null,
        salary_min: fallbackCandidate.salaryMin ?? null,
        salary_max: fallbackCandidate.salaryMax ?? null,
        health_priorities: fallbackCandidate.healthPriorities ?? [],
        language_proficiencies: (fallbackCandidate.languages || []).map((lang) => ({
          language: lang,
          proficiency: null,
        })),
        has_applied: Boolean(fallbackCandidate.hasApplied),
        ...(fallbackCandidate.hasApplied && fallbackCandidate.email
          ? { email: fallbackCandidate.email }
          : {}),
      }
    : { ...base, id: candidateId ?? null };

  return {
    success: true,
    data: merged,
  };
}
