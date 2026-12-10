const EmployeeProfile = require("../repositories/employeeProfile.repository");
const Job = require("../repositories/job.repository");
const Match = require("../repositories/match.repository");
const { matchEmployee, matchEmployer } = require("../services/aiClient");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

const getEmployeeMatches = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYEE") {
    throw new ApiError("Forbidden", 403);
  }

  const userId = req.user.id;
  const profile = await EmployeeProfile.findByUserId(userId);

  if (!profile || !profile.location) {
    throw new ApiError("Complete your profile first", 400);
  }

  const jobs = await Match.findNonDismissedActiveJobs(userId);

  if (jobs.length === 0) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  const aiResponse = await matchEmployee(profile, jobs);
  const matches = aiResponse.matches || [];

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

const getEmployerMatches = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYER") {
    throw new ApiError("Forbidden", 403);
  }

  let { desiredProfile } = req.body;

  if (!desiredProfile || Object.keys(desiredProfile).length === 0) {
    const latestJob = await Job.findLatestActiveByEmployer(req.user.id);

    if (latestJob) {
      desiredProfile = {
        location: latestJob.location,
        work_type: latestJob.work_type,
        salary_offer_min: latestJob.salary_min,
        salary_offer_max: latestJob.salary_max,
        institution_type: latestJob.institution_type,
        languages: latestJob.languages,
        culture: latestJob.culture,
        health_priorities: latestJob.health_priorities,
        free_text: latestJob.description,
      };
    } else {
      desiredProfile = {};
    }
  }

  const candidates = await EmployeeProfile.findAllWithUsers();

  if (candidates.length === 0) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  const aiResponse = await matchEmployer(desiredProfile, candidates);
  const matches = aiResponse.matches || [];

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

const dismissMatch = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYEE") {
    throw new ApiError("Forbidden", 403);
  }

  const { jobId } = req.body;
  if (!jobId) {
    throw new ApiError("Job ID is required", 400);
  }

  await Match.dismiss(req.user.id, jobId);

  res.status(200).json({
    success: true,
    message: "Match dismissed successfully",
  });
});

const restoreMatch = catchAsync(async (req, res) => {
  if (req.user.role !== "EMPLOYEE") {
    throw new ApiError("Forbidden", 403);
  }

  const { jobId } = req.body;
  if (!jobId) {
    throw new ApiError("Job ID is required", 400);
  }

  await Match.restore(req.user.id, jobId);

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
