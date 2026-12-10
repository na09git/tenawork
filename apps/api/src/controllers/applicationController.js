const { query } = require("../config/db");
const ApiError = require("../utils/apiError.js");
const catchAsync = require("../utils/catchAsync.js");

const createApplication = catchAsync(async (req, res, next) => {
  if (req.user.role !== "EMPLOYEE" && req.user.role !== "PROFESSIONAL") {
    return next(new ApiError("Only professionals can apply to jobs", 403));
  }

  const professionalId = req.user.id;
  const { jobId, coverLetter } = req.body;

  if (!jobId) {
    return next(new ApiError("Job ID is required", 400));
  }

  // Verify job exists and is active
  const jobCheck = await query(
    `SELECT * FROM jobs WHERE id = $1 AND is_active = true`,
    [jobId],
  );
  if (jobCheck.rows.length === 0) {
    return next(new ApiError("Job not found or no longer active", 404));
  }

  try {
    const result = await query(
      `INSERT INTO applications (job_id, professional_id, cover_letter, status)
       VALUES ($1, $2, $3, 'PENDING')
       RETURNING *`,
      [jobId, professionalId, coverLetter || null],
    );

    res.status(201).json({
      success: true,
      data: result.rows[0],
    });
  } catch (err) {
    if (err.code === "23505") {
      // unique_violation
      return next(new ApiError("You have already applied to this job", 409));
    }
    throw err;
  }
});

const getApplications = catchAsync(async (req, res, next) => {
  if (req.user.role !== "EMPLOYEE" && req.user.role !== "PROFESSIONAL") {
    return next(new ApiError("Forbidden", 403));
  }

  const professionalId = req.user.id;

  const result = await query(
    `SELECT a.*, j.title as job_title, j.location as job_location, 
            (SELECT company_name FROM employer_profiles WHERE user_id = j.employer_id) as institution_name
     FROM applications a
     JOIN jobs j ON a.job_id = j.id
     WHERE a.professional_id = $1
     ORDER BY a.applied_at DESC`,
    [professionalId],
  );

  // Map snake_case to camelCase for the frontend if needed, or just send rows.
  // The frontend mock expects: id, jobTitle, institution, location, dateApplied, status.
  const formattedData = result.rows.map((row) => ({
    id: row.id,
    jobId: row.job_id,
    jobTitle: row.job_title,
    institution: row.institution_name || "Unknown Institution",
    location: row.job_location,
    dateApplied: row.applied_at,
    status: row.status,
  }));

  res.json({
    success: true,
    data: formattedData,
  });
});

/**
 * GET /jobs/:jobId/applications
 * NEW — did not exist before. Lets the employer who OWNS a job see
 * everyone who applied to it.
 *
 * Ownership check follows the same pattern as updateJob/deleteJob in
 * jobController.js: look up the job, 404 if missing, 403 if the
 * requester isn't the employer who posted it.
 *
 * ASSUMPTION — adjust to match your real schema:
 * I don't have your `users` table or a professional-profile table, so
 * this assumes:
 *   - a `users` table with columns: id, email, name (or full_name)
 *   - an OPTIONAL `professional_profiles` table keyed by user_id,
 *     mirroring how `employer_profiles` is used elsewhere
 * If your columns are named differently (e.g. first_name/last_name,
 * or profile data lives in a JSON column), tell me and I'll adjust
 * the SELECT below — the ownership-check and route logic won't change.
 */
const getJobApplicants = catchAsync(async (req, res, next) => {
  if (req.user.role !== "EMPLOYER") {
    return next(new ApiError("Forbidden", 403));
  }

  const { jobId } = req.params;
  const employerId = req.user.id;

  // Verify the job exists and belongs to this employer
  const jobCheck = await query(`SELECT * FROM jobs WHERE id = $1`, [jobId]);
  if (jobCheck.rows.length === 0) {
    return next(new ApiError("Job not found", 404));
  }
  if (jobCheck.rows[0].employer_id !== employerId) {
    return next(new ApiError("Forbidden", 403));
  }

  const result = await query(
    `SELECT a.*,
            u.email AS applicant_email,
            ep.work_type AS applicant_work_type,
            ep.location AS applicant_location,
            ep.institution_type AS applicant_institution_type,
            ep.health_priorities AS applicant_health_priorities
     FROM applications a
     JOIN users u ON u.id = a.professional_id
     LEFT JOIN employee_profiles ep ON ep.user_id = a.professional_id
     WHERE a.job_id = $1
     ORDER BY a.applied_at DESC`,
    [jobId],
  );

  const formattedData = result.rows.map((row) => ({
    id: row.id,
    jobId: row.job_id,
    professionalId: row.professional_id,
    name: row.applicant_email
      ? row.applicant_email.split("@")[0]
      : "Professional",
    email: row.applicant_email,
    work_type: row.applicant_work_type || null,
    location: row.applicant_location || null,
    institution_type: row.applicant_institution_type || null,
    health_priorities: row.applicant_health_priorities || [],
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
