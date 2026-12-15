const Application = require("../repositories/application.repository");
const Job = require("../repositories/job.repository");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");

const APPLICANT_ROLES = ["EMPLOYEE", "PROFESSIONAL"];
const MAX_COVER_LETTER_LENGTH = 2000;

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
    status: row.status,
  }));

  res.json({
    success: true,
    data: formattedData,
  });
});

const getJobApplicants = catchAsync(async (req, res, next) => {
  const { jobId } = req.params;
  const job = await Job.findById(jobId);

  if (!job) {
    return next(new ApiError("Job not found", 404));
  }
  if (job.employer_id !== req.user.id) {
    return next(new ApiError("Forbidden", 403));
  }

  const rows = await Application.findByJobId(jobId);

  const formattedData = rows.map((row) => ({
    id: row.id,
    jobId: row.job_id,
    professionalId: row.professional_id,
    name:
      row.applicant_name && String(row.applicant_name).trim()
        ? String(row.applicant_name).trim()
        : "Professional",
    email: row.applicant_email,
    work_type: row.applicant_work_type || null,
    location: row.applicant_location || null,
    institution_type: row.applicant_institution_type || null,
    health_priorities: row.applicant_health_priorities || [],
    verification_status: row.applicant_verification_status || "unverified",
    coverLetter: row.cover_letter,
    status: row.status,
    dateApplied: row.applied_at,
  }));

  res.json({
    success: true,
    data: formattedData,
  });
});

module.exports = {
  createApplication,
  getApplications,
  getJobApplicants,
};
