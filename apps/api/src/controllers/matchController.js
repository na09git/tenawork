const { query } = require("../config/db");
const { matchEmployee, matchEmployer } = require("../services/aiClient");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

// GET: Employee job matches
const getEmployeeMatches = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYEE") {
    throw new ApiError(403, "Forbidden");
  }

  const userId = req.user.id;

  // Get employee profile
  const profileResult = await query(
    `SELECT * FROM employee_profiles WHERE user_id = $1`,
    [userId],
  );

  if (profileResult.rows.length === 0 || !profileResult.rows[0].location) {
    throw new ApiError(400, "Complete your profile first");
  }

  const profile = profileResult.rows[0];

  // Get all active jobs NOT dismissed by this user
  const jobsResult = await query(
    `SELECT * FROM jobs
     WHERE is_active = true
       AND id NOT IN (
         SELECT job_id FROM dismissed_matches WHERE user_id = $1
       )`,
    [userId],
  );

  const jobs = jobsResult.rows;

  if (jobs.length === 0) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  // Call AI Engine
  const aiResponse = await matchEmployee(profile, jobs);

  // Fallback if AI returns no matches
  const matches = aiResponse.matches || [];

  // Merge AI matches with full job details
  const topMatches = matches.slice(0, 3).map((match) => {
    const fullJob = jobs.find(
      (job) =>
        String(job.id) === String(match.job_id || match.jobId || match.id),
    );

    return {
      ...(fullJob || {}),
      ...match,
    };
  });

  res.status(200).json({
    success: true,
    data: topMatches,
  });
});

// GET: Employer candidate matches
const getEmployerMatches = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError(403, "Forbidden");
  }

  let { desiredProfile } = req.body;

  // Fallback: use employer's most recent active job posting
  if (!desiredProfile || Object.keys(desiredProfile).length === 0) {
    const jobResult = await query(
      `SELECT * FROM jobs
       WHERE employer_id = $1 AND is_active = true
       ORDER BY created_at DESC
       LIMIT 1`,
      [req.user.id],
    );

    if (jobResult.rows.length > 0) {
      const job = jobResult.rows[0];

      desiredProfile = {
        location: job.location,
        work_type: job.work_type,
        salary_offer_min: job.salary_min,
        salary_offer_max: job.salary_max,
        institution_type: job.institution_type,
        languages: job.languages,
        culture: job.culture,
        health_priorities: job.health_priorities,
        free_text: job.description,
      };
    } else {
      desiredProfile = {};
    }
  }

  // Get employee profiles and email addresses
  const candidatesResult = await query(
    `SELECT p.*, u.email
     FROM employee_profiles p
     JOIN users u ON p.user_id = u.id`,
  );

  const candidates = candidatesResult.rows;

  if (candidates.length === 0) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  // Call AI Engine
  const aiResponse = await matchEmployer(desiredProfile, candidates);

  const matches = aiResponse.matches || [];

  // Merge AI matches with full candidate details
  const topMatches = matches.slice(0, 10).map((match) => {
    const fullCandidate = candidates.find(
      (candidate) =>
        String(candidate.id) ===
        String(match.candidate_id || match.candidateId || match.id),
    );

    return {
      ...(fullCandidate || {}),
      ...match,
    };
  });

  res.status(200).json({
    success: true,
    data: topMatches,
  });
});

// POST: Dismiss an employee's job match
const dismissMatch = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYEE") {
    throw new ApiError(403, "Forbidden");
  }

  const userId = req.user.id;
  const { jobId } = req.body;

  if (!jobId) {
    throw new ApiError(400, "Job ID is required");
  }

  await query(
    `INSERT INTO dismissed_matches (user_id, job_id)
     VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [userId, jobId],
  );

  res.status(200).json({
    success: true,
    message: "Match dismissed successfully",
  });
});

// DELETE: Restore a dismissed employee job match
const restoreMatch = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYEE") {
    throw new ApiError(403, "Forbidden");
  }

  const userId = req.user.id;
  const { jobId } = req.body;

  if (!jobId) {
    throw new ApiError(400, "Job ID is required");
  }

  await query(
    `DELETE FROM dismissed_matches
     WHERE user_id = $1 AND job_id = $2`,
    [userId, jobId],
  );

  res.status(200).json({
    success: true,
    message: "Match restored successfully",
  });
});

module.exports = {
  getEmployeeMatches,
  getEmployerMatches,
  dismissMatch,
  restoreMatch,
};
