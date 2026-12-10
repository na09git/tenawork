const { query } = require("../config/db");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

// GET EMPLOYEE PROFILE
const getProfile = catchAsync(async (req, res, next) => {
  const userId = req.user.id;

  const result = await query(
    `SELECT * FROM employee_profiles WHERE user_id = $1`,
    [userId],
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, "Profile not found");
  }

  res.status(200).json({
    success: true,
    data: result.rows[0],
  });
});

// UPDATE EMPLOYEE PROFILE
const updateProfile = catchAsync(async (req, res, next) => {
  const userId = req.user.id;

  const {
    location,
    workType,
    salaryMin,
    salaryMax,
    institutionType,
    languages,
    culture,
    healthPriorities,
    freeText,
  } = req.body;

  const result = await query(
    `INSERT INTO employee_profiles 
      (
        user_id,
        location,
        work_type,
        salary_min,
        salary_max,
        institution_type,
        languages,
        culture,
        health_priorities,
        free_text
      )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)

    ON CONFLICT (user_id) DO UPDATE SET
      location = EXCLUDED.location,
      work_type = EXCLUDED.work_type,
      salary_min = EXCLUDED.salary_min,
      salary_max = EXCLUDED.salary_max,
      institution_type = EXCLUDED.institution_type,
      languages = EXCLUDED.languages,
      culture = EXCLUDED.culture,
      health_priorities = EXCLUDED.health_priorities,
      free_text = EXCLUDED.free_text,
      updated_at = NOW()

    RETURNING *`,
    [
      userId,
      location,
      workType,
      salaryMin,
      salaryMax,
      institutionType,
      languages,
      culture,
      healthPriorities,
      freeText,
    ],
  );

  res.status(200).json({
    success: true,
    message: "Employee profile updated successfully",
    data: result.rows[0],
  });
});

module.exports = {
  getProfile,
  updateProfile,
};
