const axios = require("axios");

const aiClient = axios.create({
  baseURL: process.env.AI_ENGINE_URL || "http://127.0.0.1:8000",
  timeout: 10000,
});

const toOptionalNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const cleanStringOrNull = (value) => {
  if (typeof value !== "string") return value ?? null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const formatPreferencesForAi = (preferences = {}) => {
  if (!preferences || typeof preferences !== "object") return {};
  const location = cleanStringOrNull(preferences.location);
  const city = cleanStringOrNull(preferences.city) || location;

  return {
    ...preferences,
    location: location || city || null,
    city: city || null,
    salary_min: toOptionalNumber(preferences.salary_min ?? preferences.salaryMin),
    salary_max: toOptionalNumber(preferences.salary_max ?? preferences.salaryMax),
    salary_offer_min: toOptionalNumber(
      preferences.salary_offer_min ??
        preferences.salaryOfferMin ??
        preferences.salary_min ??
        preferences.salaryMin,
    ),
    salary_offer_max: toOptionalNumber(
      preferences.salary_offer_max ??
        preferences.salaryOfferMax ??
        preferences.salary_max ??
        preferences.salaryMax,
    ),
    salary_expectation_min: toOptionalNumber(
      preferences.salary_expectation_min ??
        preferences.salaryExpectationMin ??
        preferences.salary_min ??
        preferences.salaryMin,
    ),
    salary_expectation_max: toOptionalNumber(
      preferences.salary_expectation_max ??
        preferences.salaryExpectationMax ??
        preferences.salary_max ??
        preferences.salaryMax,
    ),
    years_experience: toOptionalNumber(
      preferences.years_experience ?? preferences.yearsExperience,
    ),
  };
};

const formatJobForAi = (job = {}) => {
  if (!job || typeof job !== "object") return {};
  const location = cleanStringOrNull(job.location);
  const city = cleanStringOrNull(job.city) || location;

  return {
    ...job,
    city: city || null,
    location: location || city || null,
    salary_min: toOptionalNumber(job.salary_min ?? job.salaryMin),
    salary_max: toOptionalNumber(job.salary_max ?? job.salaryMax),
  };
};

const extractRawMatches = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  if (Array.isArray(payload.matches)) return payload.matches;
  if (Array.isArray(payload.recommendations)) return payload.recommendations;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.data?.matches)) return payload.data.matches;
  if (Array.isArray(payload.data?.recommendations)) {
    return payload.data.recommendations;
  }
  return [];
};

const normalizeMatchesResponse = (payload) => {
  const raw = extractRawMatches(payload).filter(
    (item) => item && typeof item === "object",
  );
  const matches = [...raw].sort(
    (a, b) => (Number(b.score) || 0) - (Number(a.score) || 0),
  );
  return { matches };
};

const matchEmployee = async (preferences, jobs, engineConfig = null) => {
  try {
    const formattedPreferences = formatPreferencesForAi(preferences);
    const formattedJobs = Array.isArray(jobs) ? jobs.map(formatJobForAi) : [];
    const body = {
      preferences: formattedPreferences,
      jobs: formattedJobs,
    };
    if (engineConfig?.weights) {
      body.weights = engineConfig.weights;
    }
    if (engineConfig?.model_key || engineConfig?.modelKey) {
      body.model_key = engineConfig.model_key || engineConfig.modelKey;
    }

    const response = await aiClient.post("/match/employee", body);
    return normalizeMatchesResponse(response.data);
  } catch (error) {
    const status = error.response?.status
      ? ` (HTTP ${error.response.status})`
      : "";
    console.error(
      `AI Engine request failed [POST /match/employee]${status}:`,
      error.response?.data || error.message,
    );
    return { matches: [] };
  }
};

const matchEmployer = async (desiredProfile, candidates, engineConfig = null) => {
  try {
    const formattedDesired = formatPreferencesForAi(desiredProfile);
    const formattedCandidates = Array.isArray(candidates)
      ? candidates.map(formatPreferencesForAi)
      : [];
    const body = {
      desired_profile: formattedDesired,
      candidates: formattedCandidates,
    };
    if (engineConfig?.weights) {
      body.weights = engineConfig.weights;
    }
    if (engineConfig?.model_key || engineConfig?.modelKey) {
      body.model_key = engineConfig.model_key || engineConfig.modelKey;
    }

    const response = await aiClient.post("/match/employer", body);
    return normalizeMatchesResponse(response.data);
  } catch (error) {
    const status = error.response?.status
      ? ` (HTTP ${error.response.status})`
      : "";
    console.error(
      `AI Engine request failed [POST /match/employer]${status}:`,
      error.response?.data || error.message,
    );
    return { matches: [] };
  }
};

module.exports = {
  aiClient,
  matchEmployee,
  matchEmployer,
  formatPreferencesForAi,
  formatJobForAi,
  normalizeMatchesResponse,
};
