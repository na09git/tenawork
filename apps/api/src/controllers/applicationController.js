const Application = require("../repositories/application.repository");
const Job = require("../repositories/job.repository");
const {
  filterKnownHealthPriorities,
} = require("../constants/healthPriorities");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");

const APPLICANT_ROLES = ["EMPLOYEE", "PROFESSIONAL"];
const ALLOWED_EMPLOYER_STATUSES = [
  "REVIEWING",
  "SHORTLISTED",
  "ACCEPTED",
  "HIRED",
  "REJECTED",
];
const MAX_COVER_LETTER_LENGTH = 2000;

const toOptionalNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const normalizeStatusHistory = (rawHistory, fallbackStatus, fallbackDate) => {
  if (Array.isArray(rawHistory) && rawHistory.length > 0) {
    return rawHistory;
  }
  if (fallbackStatus && fallbackDate) {
    return [{ status: fallbackStatus, changedAt: fallbackDate }];
  }
  return [];
};

const createApplication = catchAsync(async (req, res, next) => {
  if (!APPLICANT_ROLES.includes(req.user.role)) {
    return next(new ApiError("Only professionals can apply to jobs", 403));
  }

  const { jobId, coverLetter } = req.body;
  if (!jobId) {
    return next(new ApiError("Job ID is required", 400));
  }
  if (coverLetter !== undefined && coverLetter !== null) {
    if (typeof coverLetter !== "string") {
      return next(new ApiError("Cover letter must be text", 400));
    }
    if (coverLetter.length > MAX_COVER_LETTER_LENGTH) {
      return next(
        new ApiError(
          `Cover letter must be ${MAX_COVER_LETTER_LENGTH} characters or fewer`,
          400,
        ),
      );
    }
  }

  const activeJob = await Job.findActiveById(jobId);
  if (!activeJob) {
    return next(new ApiError("Job not found or no longer active", 404));
  }

  const application = await Application.create({
    jobId,
    professionalId: req.user.id,
    coverLetter,
  });

  res.status(201).json({
    success: true,
    data: application,
  });
});

const getApplications = catchAsync(async (req, res, next) => {
  if (!APPLICANT_ROLES.includes(req.user.role)) {
    return next(new ApiError("Forbidden", 403));
  }

  const rows = await Application.findByProfessionalId(req.user.id);

  const formattedData = rows.map((row) => ({
    id: row.id,
    jobId: row.job_id,
    jobTitle: row.job_title,
    institution: row.institution_name || "Healthcare employer",
    location: row.job_location,
    city: row.job_city || null,
    isActive: row.job_is_active !== false,
    coverLetter: row.cover_letter || "",
    dateApplied: row.applied_at,
    ...(row.updated_at ? { updatedAt: row.updated_at } : {}),
    status: row.status,
    statusHistory: normalizeStatusHistory(
      row.status_history,
      row.status,
      row.updated_at || row.applied_at,
    ),
  }));

  res.json({
    success: true,
    data: formattedData,
  });
});

const getJobApplicants = catchAsync(async (req, res, next) => {
  const { jobId } = req.params;
  let job;
  try {
    job = await Job.findById(jobId);
  } catch (err) {
    if (err.code === "22P02") job = null;
    else throw err;
  }

  if (!job) {
    return next(new ApiError("Job not found", 404));
  }
  if (String(job.employer_id) !== String(req.user.id)) {
    return next(new ApiError("Forbidden", 403));
  }

  const rows = await Application.findByJobId(jobId);

  const formattedData = rows.map((row) => {
    const headline =
      [
        row.applicant_profession,
        row.applicant_clinical_specialty,
        row.applicant_highest_qualification,
      ]
        .filter(Boolean)
        .join(" · ") || null;

    return {
      id: row.id,
      jobId: row.job_id,
      professionalId: row.professional_id,
      name:
        row.applicant_name && String(row.applicant_name).trim()
          ? String(row.applicant_name).trim()
          : "Professional",
      headline,
      email: row.applicant_email,
      profession: row.applicant_profession || null,
      highest_qualification: row.applicant_highest_qualification || null,
      clinical_specialty: row.applicant_clinical_specialty || null,
      years_experience: toOptionalNumber(row.applicant_years_experience),
      work_type: row.applicant_work_type || null,
      work_mode: row.applicant_work_mode || null,
      preferred_shifts: row.applicant_preferred_shifts || null,
      location: row.applicant_location || null,
      willing_to_relocate: Boolean(row.applicant_willing_to_relocate),
      salary_min: toOptionalNumber(row.applicant_salary_min),
      salary_max: toOptionalNumber(row.applicant_salary_max),
      institution_type: row.applicant_institution_type || null,
      languages: Array.isArray(row.applicant_languages)
        ? row.applicant_languages
        : [],
      health_priorities: filterKnownHealthPriorities(
        row.applicant_health_priorities,
      ),
      is_complete: Boolean(row.applicant_is_complete),
      verification_status: row.applicant_verification_status || "unverified",
      coverLetter: row.cover_letter || "",
      status: row.status,
      dateApplied: row.applied_at,
      updatedAt: row.updated_at || row.applied_at,
      statusHistory: normalizeStatusHistory(
        row.status_history,
        row.status,
        row.updated_at || row.applied_at,
      ),
    };
  });

  res.json({
    success: true,
    data: formattedData,
  });
});

const updateApplicationStatus = catchAsync(async (req, res, next) => {
  if (req.user?.role !== "EMPLOYER") {
    return next(
      new ApiError("Only employers can update application status", 403),
    );
  }

  const { id } = req.params;
  const nextStatus = req.body?.status;

  if (!ALLOWED_EMPLOYER_STATUSES.includes(nextStatus)) {
    return next(
      new ApiError(
        `status must be one of: ${ALLOWED_EMPLOYER_STATUSES.join(", ")}`,
        400,
      ),
    );
  }

  const existing = await Application.findByIdWithJob(id);
  if (!existing) {
    return next(new ApiError("Application not found", 404));
  }

  if (String(existing.employer_id) !== String(req.user.id)) {
    return next(new ApiError("Forbidden: you do not own this job", 403));
  }

  const updated = await Application.updateStatus(id, nextStatus);

  res.status(200).json({
    success: true,
    data: {
      id: updated.id,
      jobId: updated.job_id,
      professionalId: updated.professional_id,
      status: updated.status,
      dateApplied: updated.applied_at,
      updatedAt: updated.updated_at,
      statusHistory: normalizeStatusHistory(
        updated.status_history,
        updated.status,
        updated.updated_at || updated.applied_at,
      ),
    },
  });
});

module.exports = {
  createApplication,
  getApplications,
  getJobApplicants,
  updateApplicationStatus,
};
