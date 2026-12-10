const { query } = require("../config/db");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

// GET: Employer profile
const getProfile = catchAsync(async (req, res, next) => {
  const userId = req.user.id;

  const result = await query(
    `SELECT * FROM employer_profiles WHERE user_id = $1`,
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

// UPDATE: Employer profile (create if it doesn't exist)
const updateProfile = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const { companyName, location, institutionType } = req.body;

  const result = await query(
    `INSERT INTO employer_profiles
       (user_id, company_name, location, institution_type)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET
       company_name = EXCLUDED.company_name,
       location = EXCLUDED.location,
       institution_type = EXCLUDED.institution_type,
       updated_at = NOW()
     RETURNING *`,
    [userId, companyName, location, institutionType],
  );

  res.status(200).json({
    success: true,
    message: "Employer profile updated successfully",
    data: result.rows[0],
  });
});

module.exports = {
  getProfile,
  updateProfile,
};
