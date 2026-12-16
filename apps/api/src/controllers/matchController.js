const EmployeeProfile = require("../repositories/employeeProfile.repository");
const Job = require("../repositories/job.repository");
const Application = require("../repositories/application.repository");
const Match = require("../repositories/match.repository");
const AiConfig = require("../repositories/aiConfig.repository");
const aiClient = require("../services/aiClient");
const {
  filterKnownHealthPriorities,
} = require("../constants/healthPriorities");
const catchAsync = require("../utils/catchAsync");
const ApiError = require("../utils/apiError");

const getEmployeeMatches = catchAsync(async (req, res) => {
  const userId = req.user.id;
  const profile = await EmployeeProfile.findByUserId(userId);

  if (!profile || (!profile.location && !profile.city)) {
    throw new ApiError("Complete your profile first", 400);
  }

  const jobs = await Match.findNonDismissedActiveJobs(userId);

  if (jobs.length === 0) {
    return res.status(200).json({
      success: true,
      length: 0,
      data: [],
    });
  }

  const formattedProfile = aiClient.formatPreferencesForAi(profile);
  const formattedJobs = jobs.map(aiClient.formatJobForAi);
  const engineConfig = await AiConfig.getPublishedConfigWithFallback();

  const aiResponse = await aiClient.matchEmployee(
    formattedProfile,
    formattedJobs,
    engineConfig,
  );
  const matches = Array.isArray(aiResponse?.matches)
    ? aiResponse.matches
    : [];
  const sortedMatches = [...matches].sort(
    (a, b) => (Number(b.score) || 0) - (Number(a.score) || 0),
  );

  const topMatches = sortedMatches.slice(0, 3).map((match) => {
    const matchJobId = match.job_id || match.jobId || match.id;
    const fullJob = formattedJobs.find(
      (job) => String(job.id) === String(matchJobId),
    );

    return {
      ...(fullJob || {}),
      ...match,
      weights: engineConfig.weights,
      model_key: engineConfig.model_key,
    };
  });

  res.status(200).json({
    success: true,
    length: topMatches.length,
    data: topMatches,
  });
});

const toOptionalNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const toDesiredProfileFromJob = (job) => {
  const salaryOfferMin = toOptionalNumber(job.salary_min);
  const salaryOfferMax = toOptionalNumber(job.salary_max);
  return {
    location: job.city && String(job.city).trim() ? job.city : job.location,
    city: job.city,
    work_type: job.work_type,
    work_mode: job.work_mode,
    salary_min: salaryOfferMin,
    salary_max: salaryOfferMax,
    salary_offer_min: salaryOfferMin,
    salary_offer_max: salaryOfferMax,
    institution_type: job.institution_type,
    languages: job.languages,
    culture: job.culture,
    health_priorities: job.health_priorities,
    free_text: job.description,
  };
};

const sanitizeCandidateForAi = (candidate) => {
  const salaryMin = toOptionalNumber(candidate.salary_min);
  const salaryMax = toOptionalNumber(candidate.salary_max);
  return {
    id: candidate.user_id || candidate.id,
    user_id: candidate.user_id,
    name: candidate.full_name || "Healthcare Professional",
    location: candidate.location,
    work_type: candidate.work_type,
    work_mode: candidate.work_mode,
    salary_min: salaryMin,
    salary_max: salaryMax,
    salary_expectation_min: salaryMin,
    salary_expectation_max: salaryMax,
    institution_type: candidate.institution_type,
    languages: candidate.languages,
    culture: candidate.culture,
    health_priorities: candidate.health_priorities,
    free_text: candidate.free_text,
  };
};

const serializeMatchedCandidate = (candidate, match, hasApplied, engineConfig = null) => ({
  candidate_id: candidate.user_id,
  user_id: candidate.user_id,
  name: candidate.full_name || "Healthcare Professional",
  has_applied: hasApplied,
  ...(hasApplied && candidate.email ? { email: candidate.email } : {}),
  profession: candidate.profession ?? null,
  clinical_specialty: candidate.clinical_specialty ?? null,
  highest_qualification: candidate.highest_qualification ?? null,
  years_experience: candidate.years_experience ?? null,
  location: candidate.location ?? null,
  willing_to_relocate: Boolean(candidate.willing_to_relocate),
  work_type: candidate.work_type ?? null,
  preferred_shifts: candidate.preferred_shifts ?? null,
  work_mode: candidate.work_mode ?? null,
  institution_type: candidate.institution_type ?? null,
  salary_min: candidate.salary_min ?? null,
  salary_max: candidate.salary_max ?? null,
  languages: candidate.languages ?? [],
  culture: candidate.culture ?? null,
  health_priorities: filterKnownHealthPriorities(candidate.health_priorities),
  bio: candidate.free_text ?? null,
  verification_status: candidate.verification_status || "unverified",
  score: match.score,
  breakdown: match.breakdown,
  weights: engineConfig?.weights || null,
  model_key: engineConfig?.model_key || null,
});

const getEmployerMatches = catchAsync(async (req, res) => {
  let { jobId, desiredProfile } = req.body || {};
  let targetJob = null;

  if (jobId) {
    const job = await Job.findById(jobId);
    if (!job) {
      throw new ApiError("Job not found", 404);
    }
    if (String(job.employer_id) !== String(req.user.id)) {
      throw new ApiError("Forbidden: you do not own this job", 403);
    }
    if (!job.is_active) {
      throw new ApiError("Job not found", 404);
    }
    targetJob = job;
  }

  if (!desiredProfile || Object.keys(desiredProfile).length === 0) {
    if (!targetJob) {
      targetJob = await Job.findLatestActiveByEmployer(req.user.id);
    }
    desiredProfile = targetJob ? toDesiredProfileFromJob(targetJob) : {};
  }

  const candidates = await EmployeeProfile.findAllWithUsers();

  if (candidates.length === 0) {
    return res.status(200).json({
      success: true,
      length: 0,
      data: [],
    });
  }

  const appliedIds = new Set(
    targetJob
      ? (await Application.findApplicantIdsByJobId(targetJob.id)).map(String)
      : [],
  );

  const aiCandidates = candidates.map(sanitizeCandidateForAi);
  const engineConfig = await AiConfig.getPublishedConfigWithFallback();
  const aiResponse = await aiClient.matchEmployer(
    desiredProfile,
    aiCandidates,
    engineConfig,
  );
  const matches = aiResponse.matches || [];

  const topMatches = matches
    .slice(0, 10)
    .map((match) => {
      const fullCandidate = candidates.find(
        (candidate) =>
          String(candidate.user_id || candidate.id) ===
          String(
            match.candidate_id ||
              match.candidateId ||
              match.user_id ||
              match.id,
          ),
      );

      if (!fullCandidate) return null;
      const hasApplied = appliedIds.has(String(fullCandidate.user_id));
      return serializeMatchedCandidate(fullCandidate, match, hasApplied, engineConfig);
    })
    .filter(Boolean);

  res.status(200).json({
    success: true,
    length: topMatches.length,
    data: topMatches,
  });
});

const dismissMatch = catchAsync(async (req, res) => {
  const { jobId } = req.body || {};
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
  const { jobId } = req.body || {};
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
