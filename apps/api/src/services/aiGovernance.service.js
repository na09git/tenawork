const { query } = require("../config/db");
const {
  ALLOWED_WEIGHT_KEYS,
  BASELINE_AI_CONFIG,
  WEIGHT_DEFINITIONS,
  validateAndNormalizeWeights,
  validateModelKey,
} = require("../constants/aiGovernance");
const ApiError = require("../utils/apiError");

const SIMULATION_MAX_JOBS = 20;
const SIMULATION_MAX_CANDIDATES = 10;
const SIMULATION_MAX_PAIRS = 200;
const SIMULATION_TIMEOUT_MS = 5000;

function normalizeString(val) {
  if (val === null || val === undefined) return "";
  return String(val).toLowerCase().trim();
}

function normalizeList(val) {
  if (val === null || val === undefined) return [];
  if (Array.isArray(val)) {
    return val.filter((v) => v !== null && v !== undefined).map(normalizeString);
  }
  return [normalizeString(val)];
}

function toOptionalNum(val) {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function ratioLocation(pref, actual) {
  const p = normalizeString(pref);
  const a = normalizeString(actual);
  if (!p || !a) return 0;
  if (p === a) return 1;
  if (p.includes(a) || a.includes(p)) return 0.4; // mirrors 10 / 25
  return 0;
}

function ratioWorkType(pref, actual) {
  const p = normalizeString(pref);
  if (!p) return 0;
  const list = Array.isArray(actual) ? normalizeList(actual) : [normalizeString(actual)];
  return list.includes(p) ? 1 : 0;
}

function ratioWorkMode(pref, actual) {
  const p = normalizeString(pref);
  if (!p) return 0;
  if (Array.isArray(actual)) {
    const list = normalizeList(actual).filter(Boolean);
    return list.includes(p) ? 1 : 0;
  }
  const a = normalizeString(actual);
  if (!a) return 0;
  return p === a ? 1 : 0;
}

function ratioSalary(prefMin, prefMax, actualMin, actualMax) {
  const pMin = toOptionalNum(prefMin);
  const pMax = toOptionalNum(prefMax);
  const aMin = toOptionalNum(actualMin);
  const aMax = toOptionalNum(actualMax);
  if (pMin === null || pMax === null || aMin === null || aMax === null) return 0;
  if (pMin <= aMax && aMin <= pMax) {
    if ((pMin >= aMin && pMax <= aMax) || (aMin >= pMin && aMax <= pMax)) {
      return 1;
    }
    return 0.5;
  }
  return 0;
}

function ratioInstitutionType(pref, actual) {
  const p = normalizeString(pref);
  if (!p) return 0;
  const list = Array.isArray(actual) ? normalizeList(actual) : [normalizeString(actual)];
  return list.includes(p) ? 1 : 0;
}

function ratioLanguages(pref, actual) {
  const pSet = new Set(normalizeList(pref));
  const aSet = new Set(normalizeList(actual));
  let shared = 0;
  for (const item of pSet) {
    if (aSet.has(item)) shared += 1;
  }
  return Math.min(shared * 0.5, 1);
}

function ratioCulture(pref, actual) {
  const p = normalizeString(pref);
  const a = normalizeString(actual);
  if (!p || !a) return 0;
  return p === a ? 1 : 0;
}

function ratioHealthPriorities(pref, actual) {
  const pList = normalizeList(pref);
  const aSet = new Set(normalizeList(actual));
  if (pList.length === 0) return 0;
  let shared = 0;
  for (const item of pList) {
    if (aSet.has(item)) shared += 1;
  }
  return shared / pList.length;
}

function extractWordSet(str) {
  return new Set(normalizeString(str).match(/\b\w+\b/g) || []);
}

function scoreFreeTextOverlap(prefText, actualText, actualFields) {
  const pWords = extractWordSet(prefText);
  const combined = `${normalizeString(actualText)} ${actualFields
    .filter(Boolean)
    .map(normalizeString)
    .join(" ")}`;
  const aWords = extractWordSet(combined);
  if (pWords.size === 0 || aWords.size === 0) return 0;
  let overlap = 0;
  for (const w of pWords) {
    if (aWords.has(w)) overlap += 1;
  }
  return Math.min(overlap, 5);
}

/**
 * Deterministic JS scorer mirroring apps/ai-engine/app/engine/scorer.py
 * for read-only simulation replays and match debugger explanations.
 */
function scorePairWithConfig(candidate, job, config = BASELINE_AI_CONFIG) {
  const weights = config?.weights || BASELINE_AI_CONFIG.weights;
  const modelKey = config?.model_key || "weighted_rule_v1";

  const candidateLoc = normalizeString(candidate.city)
    ? candidate.city
    : candidate.location;
  const jobLoc = normalizeString(job.city) ? job.city : job.location;

  const locRatio = ratioLocation(jobLoc, candidateLoc);
  const workTypeRatio = ratioWorkType(job.work_type, candidate.work_type);
  const workModeRatio = ratioWorkMode(job.work_mode, candidate.work_mode);
  const salaryRatio = ratioSalary(
    candidate.salary_min,
    candidate.salary_max ?? candidate.salary_min,
    job.salary_min,
    job.salary_max ?? job.salary_min,
  );
  const instRatio = ratioInstitutionType(
    job.institution_type,
    candidate.institution_type,
  );
  const langRatio = ratioLanguages(job.languages, candidate.languages);
  const cultureRatio = ratioCulture(job.culture, candidate.culture);
  const priorityRatio = ratioHealthPriorities(
    job.health_priorities,
    candidate.health_priorities,
  );

  const overlapWords = scoreFreeTextOverlap(job.description, candidate.free_text, [
    candidate.location,
    candidate.work_type,
    candidate.work_mode,
    candidate.institution_type,
    ...(candidate.languages || []),
    candidate.culture,
    ...(candidate.health_priorities || []),
  ]);

  const round2 = (n) => Math.round(n * 100) / 100;

  const breakdown = {
    location: round2(locRatio * Number(weights.location || 0)),
    work_type: round2(workTypeRatio * Number(weights.work_type || 0)),
    work_mode: round2(workModeRatio * Number(weights.work_mode || 0)),
    salary: round2(salaryRatio * Number(weights.salary || 0)),
    institution_type: round2(instRatio * Number(weights.institution_type || 0)),
    languages: round2(langRatio * Number(weights.languages || 0)),
    culture: round2(cultureRatio * Number(weights.culture || 0)),
    health_priorities: round2(priorityRatio * Number(weights.health_priorities || 0)),
    free_text_bonus: round2(
      Math.min(
        overlapWords * (Number(weights.free_text_bonus || 0) / 5),
        Number(weights.free_text_bonus || 0),
      ),
    ),
  };

  let rawTotal = Object.values(breakdown).reduce((sum, v) => sum + v, 0);
  let gatedOut = false;
  let gateReason = null;

  const isRemote =
    normalizeString(job.work_mode) === "remote" ||
    normalizeString(candidate.work_mode) === "remote";

  if (modelKey === "strict_location_v1" && !isRemote && locRatio === 0) {
    gatedOut = true;
    gateReason = "strict_location_v1 zeroed non-remote match with 0 location overlap";
    rawTotal = 0;
  }

  return {
    score: round2(Math.min(rawTotal, 100)),
    rawScore: round2(rawTotal),
    breakdown,
    gatedOut,
    gateReason,
  };
}

async function runDeterministicSimulation({ candidateConfig, baselineConfig }) {
  const startedAt = Date.now();
  const baseCfg = baselineConfig || BASELINE_AI_CONFIG;

  const [jobsRes, candidatesRes] = await Promise.all([
    query(
      `SELECT j.id, j.title, j.city, j.location, j.work_type, j.work_mode,
              j.salary_min, j.salary_max, j.institution_type, j.languages,
              j.culture, j.health_priorities, j.description
       FROM jobs j
       JOIN users u ON u.id = j.employer_id
       WHERE j.is_active = true
         AND COALESCE(u.is_suspended, false) = false
       ORDER BY j.created_at DESC, j.id ASC
       LIMIT $1`,
      [SIMULATION_MAX_JOBS],
    ),
    query(
      `SELECT ep.user_id, ep.clinical_specialty, ep.location,
              ep.work_type, ep.work_mode, ep.salary_min, ep.salary_max,
              ep.institution_type, ep.languages, ep.culture,
              ep.health_priorities, ep.free_text
       FROM employee_profiles ep
       JOIN users u ON u.id = ep.user_id
       WHERE ep.is_complete = true
         AND COALESCE(u.is_suspended, false) = false
       ORDER BY ep.updated_at DESC, ep.user_id ASC
       LIMIT $1`,
      [SIMULATION_MAX_CANDIDATES],
    ),
  ]);

  const jobs = jobsRes.rows || [];
  const candidates = candidatesRes.rows || [];

  const allScoredPairs = [];
  let sumBefore = 0;
  let sumAfter = 0;
  let above60Before = 0;
  let above60After = 0;
  let crossed60Up = 0;
  let crossed60Down = 0;
  let above80Before = 0;
  let above80After = 0;
  let crossed80Up = 0;
  let crossed80Down = 0;
  let gatedOutCount = 0;
  let rankChangedCount = 0;

  for (const job of jobs) {
    if (allScoredPairs.length >= SIMULATION_MAX_PAIRS) break;
    if (Date.now() - startedAt > SIMULATION_TIMEOUT_MS) {
      throw new ApiError("Simulation timed out while scoring snapshot", 504);
    }

    const perJobPairs = [];
    for (const candidate of candidates) {
      if (allScoredPairs.length + perJobPairs.length >= SIMULATION_MAX_PAIRS) {
        break;
      }
      const beforeRes = scorePairWithConfig(candidate, job, baseCfg);
      const afterRes = scorePairWithConfig(candidate, job, candidateConfig);

      perJobPairs.push({
        jobId: String(job.id),
        jobTitle: job.title,
        candidateId: String(candidate.user_id),
        candidateLabel: `Candidate ${String(candidate.user_id).slice(0, 8)}`,
        beforeScore: beforeRes.score,
        afterScore: afterRes.score,
        scoreDelta: Math.round((afterRes.score - beforeRes.score) * 100) / 100,
        gatedOut: afterRes.gatedOut,
      });
    }

    const beforeOrdered = [...perJobPairs].sort(
      (a, b) => b.beforeScore - a.beforeScore || a.candidateId.localeCompare(b.candidateId),
    );
    const afterOrdered = [...perJobPairs].sort(
      (a, b) => b.afterScore - a.afterScore || a.candidateId.localeCompare(b.candidateId),
    );

    const beforeRankMap = new Map(
      beforeOrdered.map((p, idx) => [p.candidateId, idx + 1]),
    );
    const afterRankMap = new Map(
      afterOrdered.map((p, idx) => [p.candidateId, idx + 1]),
    );

    for (const pair of perJobPairs) {
      const beforeRank = beforeRankMap.get(pair.candidateId);
      const afterRank = afterRankMap.get(pair.candidateId);
      const rankDelta = beforeRank - afterRank; // positive means moved UP in rank
      if (rankDelta !== 0) rankChangedCount += 1;

      sumBefore += pair.beforeScore;
      sumAfter += pair.afterScore;

      if (pair.beforeScore >= 60) above60Before += 1;
      if (pair.afterScore >= 60) above60After += 1;
      if (pair.beforeScore < 60 && pair.afterScore >= 60) crossed60Up += 1;
      if (pair.beforeScore >= 60 && pair.afterScore < 60) crossed60Down += 1;

      if (pair.beforeScore >= 80) above80Before += 1;
      if (pair.afterScore >= 80) above80After += 1;
      if (pair.beforeScore < 80 && pair.afterScore >= 80) crossed80Up += 1;
      if (pair.beforeScore >= 80 && pair.afterScore < 80) crossed80Down += 1;

      if (pair.gatedOut) gatedOutCount += 1;

      allScoredPairs.push({
        jobId: pair.jobId,
        jobTitle: pair.jobTitle,
        candidateId: pair.candidateId,
        candidateLabel: pair.candidateLabel,
        beforeScore: pair.beforeScore,
        afterScore: pair.afterScore,
        scoreDelta: pair.scoreDelta,
        beforeRank,
        afterRank,
        rankDelta,
        gatedOut: pair.gatedOut,
      });
    }
  }

  const sampleSize = allScoredPairs.length;
  const avgScoreBefore = sampleSize > 0 ? Math.round((sumBefore / sampleSize) * 100) / 100 : 0;
  const avgScoreAfter = sampleSize > 0 ? Math.round((sumAfter / sampleSize) * 100) / 100 : 0;
  const avgScoreDelta = Math.round((avgScoreAfter - avgScoreBefore) * 100) / 100;

  const topMovers = [...allScoredPairs]
    .sort(
      (a, b) =>
        Math.abs(b.rankDelta) - Math.abs(a.rankDelta) ||
        Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta),
    )
    .slice(0, 12);

  const metrics = {
    baselineVersion: Number(baseCfg.version_number || 1),
    sampleJobs: jobs.length,
    sampleCandidates: candidates.length,
    samplePairs: sampleSize,
    maxPairsCap: SIMULATION_MAX_PAIRS,
    avgScoreBefore,
    avgScoreAfter,
    avgScoreDelta,
    rankChangedCount,
    gatedOutCount,
    thresholds: {
      above60Before,
      above60After,
      crossed60Up,
      crossed60Down,
      above80Before,
      above80After,
      crossed80Up,
      crossed80Down,
    },
    durationMs: Date.now() - startedAt,
  };

  return {
    sampleSize,
    metrics,
    resultsPreview: topMovers,
  };
}

async function listDebugOptions() {
  const [jobsRes, candidatesRes] = await Promise.all([
    query(
      `SELECT j.id, j.title, j.city, j.location, j.work_type, j.work_mode
       FROM jobs j
       JOIN users u ON u.id = j.employer_id
       WHERE j.is_active = true
         AND COALESCE(u.is_suspended, false) = false
       ORDER BY j.created_at DESC, j.id ASC
       LIMIT 50`,
    ),
    query(
      `SELECT ep.user_id, ep.clinical_specialty, ep.profession, ep.location
       FROM employee_profiles ep
       JOIN users u ON u.id = ep.user_id
       WHERE ep.is_complete = true
         AND COALESCE(u.is_suspended, false) = false
       ORDER BY ep.updated_at DESC, ep.user_id ASC
       LIMIT 50`,
    ),
  ]);

  // Strict anonymization: IDs and job/specialty titles only — never names, emails, licenses, or TINs
  return {
    jobs: (jobsRes.rows || []).map((j) => ({
      id: j.id,
      label: `${j.title} · ${j.city || j.location || "Unknown"} (${j.work_mode || "Unspecified"})`,
    })),
    candidates: (candidatesRes.rows || []).map((c) => ({
      id: c.user_id,
      label: `Candidate #${String(c.user_id).slice(0, 8)} · ${c.clinical_specialty || c.profession || "Clinician"} (${c.location || "Unknown"})`,
    })),
  };
}

async function debugMatchPair({
  employeeUserId,
  jobId,
  configOverride = null,
  activeConfig = BASELINE_AI_CONFIG,
}) {
  if (!employeeUserId || !jobId) {
    throw new ApiError("Both employeeUserId and jobId are required", 400);
  }

  let effectiveConfig = activeConfig;
  if (configOverride) {
    const modelKey = validateModelKey(
      configOverride.modelKey || activeConfig.model_key,
    );
    const { weights } = validateAndNormalizeWeights(
      configOverride.weights || activeConfig.weights,
    );
    effectiveConfig = {
      ...activeConfig,
      id: configOverride.id || activeConfig.id || null,
      version_number: configOverride.version_number ?? activeConfig.version_number,
      model_key: modelKey,
      weights,
    };
  }

  const [candRes, jobRes] = await Promise.all([
    query(
      `SELECT ep.user_id, ep.profession, ep.clinical_specialty, ep.location,
              ep.work_type, ep.work_mode, ep.salary_min, ep.salary_max,
              ep.institution_type, ep.languages, ep.culture, ep.health_priorities,
              ep.free_text
       FROM employee_profiles ep
       JOIN users u ON u.id = ep.user_id
       WHERE ep.user_id = $1
         AND COALESCE(u.is_suspended, false) = false`,
      [employeeUserId],
    ),
    query(
      `SELECT j.id, j.title, j.city, j.location, j.work_type, j.work_mode,
              j.salary_min, j.salary_max, j.institution_type, j.languages,
              j.culture, j.health_priorities, j.description
       FROM jobs j
       JOIN users u ON u.id = j.employer_id
       WHERE j.id = $1
         AND COALESCE(u.is_suspended, false) = false`,
      [jobId],
    ),
  ]);

  const candidate = candRes.rows[0];
  if (!candidate) {
    throw new ApiError("Candidate profile not found", 404);
  }
  const job = jobRes.rows[0];
  if (!job) {
    throw new ApiError("Job not found", 404);
  }

  const scored = scorePairWithConfig(candidate, job, effectiveConfig);

  const factors = ALLOWED_WEIGHT_KEYS.map((key) => ({
    key,
    label: WEIGHT_DEFINITIONS[key].label,
    kind: WEIGHT_DEFINITIONS[key].kind,
    earned: scored.breakdown[key] ?? 0,
    maxWeight: Number(effectiveConfig.weights[key] ?? 0),
  }));

  // Return strictly anonymized fields (IDs + job/specialty labels; zero PII/licenses/TIN/documents)
  return {
    candidate: {
      id: candidate.user_id,
      label: `Candidate #${String(candidate.user_id).slice(0, 8)}`,
      profession: candidate.profession || null,
      clinicalSpecialty: candidate.clinical_specialty || null,
      location: candidate.location || null,
      workType: candidate.work_type || null,
      workMode: candidate.work_mode || null,
      institutionType: candidate.institution_type || null,
      languages: Array.isArray(candidate.languages) ? candidate.languages : [],
      culture: candidate.culture || null,
      healthPriorities: Array.isArray(candidate.health_priorities)
        ? candidate.health_priorities
        : [],
    },
    job: {
      id: job.id,
      title: job.title,
      location: job.city || job.location || null,
      workType: job.work_type || null,
      workMode: job.work_mode || null,
      institutionType: job.institution_type || null,
      languages: Array.isArray(job.languages) ? job.languages : [],
      culture: job.culture || null,
      healthPriorities: Array.isArray(job.health_priorities)
        ? job.health_priorities
        : [],
    },
    configUsed: {
      id: effectiveConfig.id || null,
      versionNumber: effectiveConfig.version_number ?? null,
      modelKey: effectiveConfig.model_key,
      weights: effectiveConfig.weights,
    },
    score: scored.score,
    rawScore: scored.rawScore,
    gatedOut: scored.gatedOut,
    gateReason: scored.gateReason,
    factors,
  };
}

module.exports = {
  SIMULATION_MAX_JOBS,
  SIMULATION_MAX_CANDIDATES,
  SIMULATION_MAX_PAIRS,
  SIMULATION_TIMEOUT_MS,
  scorePairWithConfig,
  runDeterministicSimulation,
  listDebugOptions,
  debugMatchPair,
};
