const EmployerProfile = require("../repositories/employer.repository");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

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

module.exports = {
  getProfile,
  updateProfile,
};
