const SavedJob = require("../repositories/savedJob.repository");
const Job = require("../repositories/job.repository");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

const getSavedJobs = catchAsync(async (req, res) => {
  const rows = await SavedJob.findByProfessionalId(req.user.id);
  res.status(200).json({
    success: true,
    data: rows,
  });
});

const saveJob = catchAsync(async (req, res) => {
  const { jobId } = req.body;
  const activeJob = await Job.findActiveById(jobId);
  if (!activeJob) {
    throw new ApiError("Job not found or no longer active", 404);
  }

  const { created, savedJob } = await SavedJob.save(req.user.id, jobId);
  res.status(created ? 201 : 200).json({
    success: true,
    data: savedJob,
  });
});

const removeSavedJob = catchAsync(async (req, res) => {
  const { jobId } = req.params;
  await SavedJob.remove(req.user.id, jobId);
  res.status(200).json({
    success: true,
    message: "Saved job removed",
  });
});

module.exports = {
  getSavedJobs,
  saveJob,
  removeSavedJob,
};
