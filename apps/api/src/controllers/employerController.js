const EmployerProfile = require("../repositories/employer.repository");
const EmployeeProfile = require("../repositories/employeeProfile.repository");
const Application = require("../repositories/application.repository");
const {
  filterKnownHealthPriorities,
} = require("../constants/healthPriorities");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

const serializeCandidateDossier = (candidate, hasApplied) => ({
  candidate_id: candidate.user_id,
  user_id: candidate.user_id,
  name:
    candidate.full_name && String(candidate.full_name).trim()
      ? String(candidate.full_name).trim()
      : "Healthcare Professional",
  has_applied: Boolean(hasApplied),
  ...(hasApplied && candidate.email ? { email: candidate.email } : {}),
  profession: candidate.profession ?? null,
  clinical_specialty: candidate.clinical_specialty ?? null,
  highest_qualification: candidate.highest_qualification ?? null,
  years_experience:
    candidate.years_experience !== null &&
    candidate.years_experience !== undefined
      ? Number(candidate.years_experience)
      : null,
  has_license: Boolean(candidate.has_license),
  certifications: Array.isArray(candidate.certifications)
    ? candidate.certifications
    : [],
  location: candidate.location ?? null,
  willing_to_relocate: Boolean(candidate.willing_to_relocate),
  work_type: candidate.work_type ?? null,
  preferred_shifts: candidate.preferred_shifts ?? null,
  work_mode: candidate.work_mode ?? null,
  institution_type: candidate.institution_type ?? null,
  salary_min:
    candidate.salary_min !== null && candidate.salary_min !== undefined
      ? Number(candidate.salary_min)
      : null,
  salary_max:
    candidate.salary_max !== null && candidate.salary_max !== undefined
      ? Number(candidate.salary_max)
      : null,
  languages: Array.isArray(candidate.languages) ? candidate.languages : [],
  culture: candidate.culture ?? null,
  health_priorities: filterKnownHealthPriorities(candidate.health_priorities),
  bio: candidate.free_text ?? null,
  verification_status: candidate.verification_status || "unverified",
});

const getProfile = catchAsync(async (req, res) => {
  const profile = await EmployerProfile.findByUserId(req.user.id);

  if (!profile) {
    throw new ApiError("Profile not found", 404);
  }

  res.status(200).json({
    success: true,
    data: profile,
  });
});

const updateProfile = catchAsync(async (req, res) => {
  const profile = await EmployerProfile.upsertByUserId(req.user.id, req.body);

  res.status(200).json({
    success: true,
    message: "Employer profile updated successfully",
    data: profile,
  });
});

const getCandidateProfile = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError("Forbidden", 403);
  }

  const candidate = await EmployeeProfile.findCompleteCandidateById(
    req.params.id,
  );

  if (
    !candidate ||
    (candidate.user_role && candidate.user_role !== "EMPLOYEE") ||
    candidate.is_complete === false
  ) {
    throw new ApiError("Candidate profile not found", 404);
  }

  const hasApplied = await Application.hasCandidateAppliedToEmployer(
    req.user.id,
    candidate.user_id,
  );

  res.status(200).json({
    success: true,
    data: serializeCandidateDossier(candidate, hasApplied),
  });
});

module.exports = {
  getProfile,
  updateProfile,
  getCandidateProfile,
};
