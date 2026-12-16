const crypto = require("crypto");
const ApiError = require("../utils/apiError");

const BASE_WEIGHT_KEYS = Object.freeze([
  "location",
  "salary",
  "work_type",
  "work_mode",
  "institution_type",
  "languages",
  "health_priorities",
  "culture",
]);

const BONUS_WEIGHT_KEY = "free_text_bonus";

const ALLOWED_WEIGHT_KEYS = Object.freeze([
  ...BASE_WEIGHT_KEYS,
  BONUS_WEIGHT_KEY,
]);

const PROTECTED_ATTRIBUTE_KEYS = Object.freeze([
  "gender",
  "sex",
  "age",
  "date_of_birth",
  "dob",
  "birth_date",
  "ethnicity",
  "race",
  "religion",
  "marital_status",
  "disability",
  "nationality",
  "national_id",
  "tin_number",
  "license_number",
  "religion_preference",
]);

const PROTECTED_SET = new Set(PROTECTED_ATTRIBUTE_KEYS);
const ALLOWED_SET = new Set(ALLOWED_WEIGHT_KEYS);

const WEIGHT_DEFINITIONS = Object.freeze({
  location: {
    label: "Location & city",
    kind: "base",
    min: 0,
    max: 45,
    defaultValue: 25,
    description: "Exact city match (100%) or same-region match (40%).",
  },
  salary: {
    label: "Salary overlap",
    kind: "base",
    min: 0,
    max: 40,
    defaultValue: 20,
    description: "Full monthly salary range containment (100%) or partial overlap (50%).",
  },
  work_type: {
    label: "Employment type",
    kind: "base",
    min: 0,
    max: 25,
    defaultValue: 10,
    description: "Matches Full-time, Part-time, or Contract.",
  },
  work_mode: {
    label: "Work mode",
    kind: "base",
    min: 0,
    max: 25,
    defaultValue: 10,
    description: "Matches On-site, Hybrid, or Remote (missing values score 0).",
  },
  institution_type: {
    label: "Facility type",
    kind: "base",
    min: 0,
    max: 25,
    defaultValue: 10,
    description: "Matches Hospital, Public Hospital, Clinic, or Health Center.",
  },
  languages: {
    label: "Shared languages",
    kind: "base",
    min: 0,
    max: 25,
    defaultValue: 10,
    description: "50% of weight per shared language, capped at full weight.",
  },
  health_priorities: {
    label: "Care priorities",
    kind: "base",
    min: 0,
    max: 25,
    defaultValue: 10,
    description: "Proportional share of requested clinical priorities matched.",
  },
  culture: {
    label: "Team culture",
    kind: "base",
    min: 0,
    max: 20,
    defaultValue: 5,
    description: "Exact workplace culture alignment.",
  },
  free_text_bonus: {
    label: "Bio & description bonus",
    kind: "bonus",
    min: 0,
    max: 15,
    defaultValue: 5,
    description: "Optional extra bonus (0–15) for bio/description keyword overlap; total score remains capped at 100.",
  },
});

const DEFAULT_WEIGHTS = Object.freeze(
  Object.fromEntries(
    ALLOWED_WEIGHT_KEYS.map((key) => [key, WEIGHT_DEFINITIONS[key].defaultValue]),
  ),
);

const ALLOWED_MODELS = Object.freeze([
  {
    key: "weighted_rule_v1",
    label: "Weighted Rule Scorer v1",
    description:
      "Sums all 8 base factor weights (total 100) plus the optional bio/description keyword bonus, capped at 100.",
  },
  {
    key: "strict_location_v1",
    label: "Strict Location Gate v1",
    description:
      "Scores non-remote roles at 0 overall whenever location has zero match (no exact city or region overlap); remote roles score normally.",
  },
]);

const ALLOWED_MODEL_KEYS = Object.freeze(ALLOWED_MODELS.map((m) => m.key));

const AI_CONFIG_STATUSES = Object.freeze([
  "draft",
  "simulated",
  "published",
  "archived",
]);

const SIMULATION_FRESHNESS_HOURS = 24;

function isSecondApproverRequired() {
  return (
    String(process.env.AI_REQUIRE_SECOND_APPROVER || "")
      .trim()
      .toLowerCase() === "true"
  );
}

function computeConfigHash({ modelKey, weights }) {
  const canonical = {
    modelKey: String(modelKey || "weighted_rule_v1"),
    weights: Object.fromEntries(
      ALLOWED_WEIGHT_KEYS.map((key) => [key, Number(weights?.[key] ?? 0)]),
    ),
  };
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(canonical))
    .digest("hex");
}

function validateAndNormalizeWeights(rawWeights) {
  if (!rawWeights || typeof rawWeights !== "object" || Array.isArray(rawWeights)) {
    throw new ApiError("weights must be a JSON object", 400);
  }

  const normalized = {};

  for (const [rawKey, rawVal] of Object.entries(rawWeights)) {
    const key = String(rawKey || "").trim();
    const lower = key.toLowerCase();

    if (PROTECTED_SET.has(lower)) {
      throw new ApiError(
        `Protected attribute '${key}' cannot be used in AI scoring configuration`,
        400,
      );
    }
    if (!ALLOWED_SET.has(key)) {
      throw new ApiError(
        `Unknown weight factor '${key}'. Allowed keys: ${ALLOWED_WEIGHT_KEYS.join(", ")}`,
        400,
      );
    }

    if (typeof rawVal === "boolean" || rawVal === null || rawVal === undefined || rawVal === "") {
      throw new ApiError(`Weight '${key}' must be an integer`, 400);
    }

    const num = Number(rawVal);
    if (!Number.isFinite(num) || !Number.isInteger(num)) {
      throw new ApiError(`Weight '${key}' must be a whole integer`, 400);
    }

    const bounds = WEIGHT_DEFINITIONS[key];
    if (num < bounds.min || num > bounds.max) {
      throw new ApiError(
        `Weight '${key}' must be between ${bounds.min} and ${bounds.max}`,
        400,
      );
    }

    normalized[key] = num;
  }

  for (const key of ALLOWED_WEIGHT_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(normalized, key)) {
      throw new ApiError(`Missing required weight factor '${key}'`, 400);
    }
  }

  const baseTotal = BASE_WEIGHT_KEYS.reduce(
    (sum, key) => sum + normalized[key],
    0,
  );
  if (baseTotal !== 100) {
    throw new ApiError(
      `The 8 base factor weights must total exactly 100 (received ${baseTotal})`,
      400,
    );
  }

  return {
    weights: normalized,
    baseTotal,
    bonusWeight: normalized[BONUS_WEIGHT_KEY],
  };
}

function validateModelKey(rawModelKey) {
  const key = String(rawModelKey || "").trim();
  if (!ALLOWED_MODEL_KEYS.includes(key)) {
    throw new ApiError(
      `modelKey must be one of: ${ALLOWED_MODEL_KEYS.join(", ")}`,
      400,
    );
  }
  return key;
}

const BASELINE_AI_CONFIG = Object.freeze({
  id: null,
  version_number: 1,
  name: "Baseline Rule Scorer v1",
  status: "published",
  model_key: "weighted_rule_v1",
  weights: { ...DEFAULT_WEIGHTS },
  base_total: 100,
  bonus_weight: DEFAULT_WEIGHTS.free_text_bonus,
  config_hash: computeConfigHash({
    modelKey: "weighted_rule_v1",
    weights: DEFAULT_WEIGHTS,
  }),
});

module.exports = {
  BASE_WEIGHT_KEYS,
  BONUS_WEIGHT_KEY,
  ALLOWED_WEIGHT_KEYS,
  PROTECTED_ATTRIBUTE_KEYS,
  WEIGHT_DEFINITIONS,
  DEFAULT_WEIGHTS,
  ALLOWED_MODELS,
  ALLOWED_MODEL_KEYS,
  AI_CONFIG_STATUSES,
  SIMULATION_FRESHNESS_HOURS,
  BASELINE_AI_CONFIG,
  isSecondApproverRequired,
  computeConfigHash,
  validateAndNormalizeWeights,
  validateModelKey,
};
