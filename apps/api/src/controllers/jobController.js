const Job = require("../repositories/job.repository");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");
const geocodeAddress = require("../utils/geoCode.js");
const verifyJobOwnership = async (jobId, employerId) => {
  const job = await Job.findById(jobId);
  if (!job) {
    throw new ApiError("Job not found", 404);
  }
  if (String(job.employer_id) !== String(employerId)) {
    throw new ApiError("Forbidden", 403);
  }
  return job;
};

const getJobs = catchAsync(async (req, res) => {
  const { jobs, pagination } = await Job.findAllActive(req.query);

  res.status(200).json({
    success: true,
    data: jobs,
    pagination,
  });
});

const getAvailableCities = catchAsync(async (req, res) => {
  const cities = await Job.getAvailableCities();

  res.status(200).json({
    success: true,
    data: cities,
  });
});

const getMyJobs = catchAsync(async (req, res) => {
  const { jobs, pagination } = await Job.findActiveByEmployer(
    req.user.id,
    req.query,
  );

  res.status(200).json({
    success: true,
    data: jobs,
    pagination,
  });
});

const getMyJobById = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError("Forbidden", 403);
  }

  const job = await verifyJobOwnership(req.params.id, req.user.id);

  res.status(200).json({
    success: true,
    data: job,
  });
});

const getJobById = catchAsync(async (req, res) => {
  const job = await Job.findActiveById(req.params.id);

  if (!job) {
    throw new ApiError("Job not found", 404);
  }

  res.status(200).json({
    success: true,
    data: job,
  });
});

const createJob = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError("Forbidden", 403);
  }

  const payload = { ...req.body };

  if (!payload.city && payload.location) {
    payload.city = payload.location;
  }

  if (
    (!payload.coordinates || payload.coordinates.length !== 2) &&
    payload.city
  ) {
    const coords = await geocodeAddress(payload.location, payload.city);
    if (coords) {
      payload.coordinates = coords;
    }
  }

  if (
    payload.salaryMin !== undefined &&
    payload.salaryMax !== undefined &&
    Number(payload.salaryMax) < Number(payload.salaryMin)
  ) {
    throw new ApiError("Maximum salary cannot be below minimum salary", 400);
  }

  const job = await Job.create(req.user.id, payload);

  res.status(201).json({
    success: true,
    data: job,
  });
});

const updateJob = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError("Forbidden", 403);
  }

  const existingJob = await verifyJobOwnership(req.params.id, req.user.id);

  if (Object.keys(req.body).length === 0) {
    throw new ApiError("No fields provided to update", 400);
  }

  const payload = { ...req.body };

  const effectiveSalaryMin =
    payload.salaryMin !== undefined && payload.salaryMin !== ""
      ? payload.salaryMin
      : existingJob.salary_min;
  const effectiveSalaryMax =
    payload.salaryMax !== undefined && payload.salaryMax !== ""
      ? payload.salaryMax
      : existingJob.salary_max;

  if (
    effectiveSalaryMin !== null &&
    effectiveSalaryMin !== undefined &&
    effectiveSalaryMax !== null &&
    effectiveSalaryMax !== undefined &&
    Number(effectiveSalaryMax) < Number(effectiveSalaryMin)
  ) {
    throw new ApiError("Maximum salary cannot be below minimum salary", 400);
  }

  if (
    (!payload.coordinates || payload.coordinates.length !== 2) &&
    (payload.city || payload.location)
  ) {
    const coords = await geocodeAddress(
      payload.location,
      payload.city || payload.location,
    );
    if (coords) {
      payload.coordinates = coords;
    }
  }

  const updatedJob = await Job.updateById(req.params.id, payload);

  if (!updatedJob) {
    throw new ApiError("Invalid fields provided to update", 400);
  }

  res.status(200).json({
    success: true,
    data: updatedJob,
  });
});

const deleteJob = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError("Forbidden", 403);
  }

  await verifyJobOwnership(req.params.id, req.user.id);
  await Job.softDelete(req.params.id);

  res.status(200).json({
    success: true,
    message: "Job deleted successfully",
  });
});

module.exports = {
  getJobs,
  getAvailableCities,
  getMyJobs,
  getMyJobById,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
};
