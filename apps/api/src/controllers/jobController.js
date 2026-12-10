const { query } = require("../config/db");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

// GET: All active jobs with optional filters
const getJobs = catchAsync(async (req, res) => {
  const { location, workType, institutionType, keyword, salaryMin, salaryMax } =
    req.query;

  let sql = `SELECT * FROM jobs WHERE is_active = true`;
  const params = [];

  if (keyword) {
    params.push(`%${keyword}%`);
    sql += ` AND title ILIKE $${params.length}`;
  }

  if (location) {
    params.push(location);
    sql += ` AND location ILIKE $${params.length}`;
  }

  if (workType) {
    params.push(workType);
    sql += ` AND work_type = $${params.length}`;
  }

  if (institutionType) {
    params.push(institutionType);
    sql += ` AND institution_type = $${params.length}`;
  }

  if (salaryMin) {
    params.push(Number(salaryMin));
    sql += ` AND salary_max >= $${params.length}`;
  }

  if (salaryMax) {
    params.push(Number(salaryMax));
    sql += ` AND salary_min <= $${params.length}`;
  }

  sql += ` ORDER BY created_at DESC`;

  const result = await query(sql, params);

  res.status(200).json({
    success: true,
    data: result.rows,
  });
});

// GET: All active jobs posted by the authenticated employer
const getMyJobs = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError(403, "Forbidden");
  }

  const employerId = req.user.id;

  const result = await query(
    `SELECT j.*,
            COUNT(a.id)::int AS applicant_count
     FROM jobs j
     LEFT JOIN applications a ON a.job_id = j.id
     WHERE j.employer_id = $1 AND j.is_active = true
     GROUP BY j.id
     ORDER BY j.created_at DESC`,
    [employerId],
  );

  res.status(200).json({
    success: true,
    data: result.rows,
  });
});

// GET: Employer's job by ID (includes inactive jobs)
const getMyJobById = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError(403, "Forbidden");
  }

  const { id } = req.params;
  const employerId = req.user.id;

  const result = await query(`SELECT * FROM jobs WHERE id = $1`, [id]);

  if (result.rows.length === 0) {
    throw new ApiError(404, "Job not found");
  }

  if (String(result.rows[0].employer_id) !== String(employerId)) {
    throw new ApiError(403, "Forbidden");
  }

  res.status(200).json({
    success: true,
    data: result.rows[0],
  });
});

// GET: Single active job by ID
const getJobById = catchAsync(async (req, res) => {
  const { id } = req.params;

  const result = await query(
    `SELECT * FROM jobs WHERE id = $1 AND is_active = true`,
    [id],
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, "Job not found");
  }

  res.status(200).json({
    success: true,
    data: result.rows[0],
  });
});

// CREATE: New job
const createJob = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError(403, "Forbidden");
  }

  const employerId = req.user.id;

  const {
    title,
    location,
    workType,
    salaryMin,
    salaryMax,
    institutionType,
    languages,
    culture,
    healthPriorities,
    description,
  } = req.body;

  const result = await query(
    `INSERT INTO jobs
       (employer_id, title, location, work_type, salary_min, salary_max,
        institution_type, languages, culture, health_priorities, description)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      employerId,
      title,
      location,
      workType,
      salaryMin,
      salaryMax,
      institutionType,
      languages,
      culture,
      healthPriorities,
      description,
    ],
  );

  res.status(201).json({
    success: true,
    data: result.rows[0],
  });
});

// UPDATE: Employer's job
const updateJob = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError(403, "Forbidden");
  }

  const { id } = req.params;
  const employerId = req.user.id;

  // Verify job exists and belongs to this employer
  const jobCheck = await query(`SELECT * FROM jobs WHERE id = $1`, [id]);

  if (jobCheck.rows.length === 0) {
    throw new ApiError(404, "Job not found");
  }

  if (String(jobCheck.rows[0].employer_id) !== String(employerId)) {
    throw new ApiError(403, "Forbidden");
  }

  const updates = Object.keys(req.body);

  if (updates.length === 0) {
    throw new ApiError(400, "No fields provided to update");
  }

  // Map camelCase request fields to database columns
  const fieldMap = {
    title: "title",
    location: "location",
    workType: "work_type",
    salaryMin: "salary_min",
    salaryMax: "salary_max",
    institutionType: "institution_type",
    languages: "languages",
    culture: "culture",
    healthPriorities: "health_priorities",
    description: "description",
    isActive: "is_active",
  };

  const params = [];
  const setClauses = [];

  for (const field of updates) {
    if (fieldMap[field]) {
      params.push(req.body[field]);
      setClauses.push(`${fieldMap[field]} = $${params.length}`);
    }
  }

  if (setClauses.length === 0) {
    throw new ApiError(400, "Invalid fields provided to update");
  }

  let sql = `UPDATE jobs SET ${setClauses.join(", ")}`;
  sql += `, updated_at = NOW() WHERE id = $${params.length + 1} RETURNING *`;

  params.push(id);

  const result = await query(sql, params);

  res.status(200).json({
    success: true,
    data: result.rows[0],
  });
});

// DELETE: Soft-delete employer's job
const deleteJob = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError(403, "Forbidden");
  }

  const { id } = req.params;
  const employerId = req.user.id;

  // Verify job exists and belongs to this employer
  const jobCheck = await query(`SELECT * FROM jobs WHERE id = $1`, [id]);

  if (jobCheck.rows.length === 0) {
    throw new ApiError(404, "Job not found");
  }

  if (String(jobCheck.rows[0].employer_id) !== String(employerId)) {
    throw new ApiError(403, "Forbidden");
  }

  await query(
    `UPDATE jobs
     SET is_active = false, updated_at = NOW()
     WHERE id = $1`,
    [id],
  );

  res.status(200).json({
    success: true,
    message: "Job deleted successfully",
  });
});

module.exports = {
  getJobs,
  getMyJobs,
  getMyJobById,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
};
