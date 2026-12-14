const EmployeeProfile = require("../repositories/employeeProfile.repository");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

const getProfile = catchAsync(async (req, res) => {
  const profile = await EmployeeProfile.findByUserId(req.user.id);

  if (!profile) {
    throw new ApiError("Profile not found", 404);
  }

  res.status(200).json({
    success: true,
    data: profile,
  });
});

const updateProfile = catchAsync(async (req, res) => {
  const normalizedPayload = EmployeeProfile.normalizeProfilePayload(req.body);
  const profile = await EmployeeProfile.upsertByUserId(
    req.user.id,
    normalizedPayload,
  );

  res.status(200).json({
    success: true,
    message: "Employee profile updated successfully",
    data: profile,
  });
});

module.exports = {
  getProfile,
  updateProfile,
};
