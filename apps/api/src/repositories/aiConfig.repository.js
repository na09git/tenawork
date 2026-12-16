const { query } = require("../config/db");
const {
  BASELINE_AI_CONFIG,
  SIMULATION_FRESHNESS_HOURS,
  computeConfigHash,
  isSecondApproverRequired,
  validateAndNormalizeWeights,
  validateModelKey,
} = require("../constants/aiGovernance");
const ApiError = require("../utils/apiError");

const CONFIG_CACHE_TTL_MS = 45 * 1000;

let cachedPublishedConfig = null;
let cachedAt = 0;

function invalidatePublishedConfigCache() {
  cachedPublishedConfig = null;
  cachedAt = 0;
}

function formatConfigSnapshot(row) {
  if (!row) return null;
  return {
    id: row.id,
    version_number: Number(row.version_number),
    name: row.name,
    status: row.status,
    model_key: row.model_key,
    weights: row.weights,
    base_total: Number(row.base_total),
    bonus_weight: Number(row.bonus_weight),
    config_hash: row.config_hash,
    simulation_hash: row.simulation_hash || null,
    last_simulated_at: row.last_simulated_at || null,
    approved_by_admin_id: row.approved_by_admin_id || null,
    published_by_admin_id: row.published_by_admin_id || null,
    published_at: row.published_at || null,
    rolled_back_from_version_id: row.rolled_back_from_version_id || null,
  };
}

async function getPublishedConfigWithFallback() {
  const now = Date.now();
  if (cachedPublishedConfig && now - cachedAt < CONFIG_CACHE_TTL_MS) {
    return cachedPublishedConfig;
  }

  try {
    const res = await query(
      `SELECT *
       FROM ai_engine_configs
       WHERE status = 'published'
       ORDER BY version_number DESC
       LIMIT 1`,
    );

    const row = res.rows[0];
    if (!row) {
      console.warn(
        "[AI Governance] No published AI config found in DB; falling back to built-in v1 baseline.",
      );
      cachedPublishedConfig = { ...BASELINE_AI_CONFIG, source: "fallback" };
      cachedAt = now;
      return cachedPublishedConfig;
    }

    const modelKey = validateModelKey(row.model_key);
    const { weights, baseTotal, bonusWeight } = validateAndNormalizeWeights(
      row.weights,
    );

    cachedPublishedConfig = {
      id: row.id,
      version_number: Number(row.version_number),
      name: row.name,
      status: row.status,
      model_key: modelKey,
      weights,
      base_total: baseTotal,
      bonus_weight: bonusWeight,
      config_hash: row.config_hash,
      source: "db",
    };
    cachedAt = now;
    return cachedPublishedConfig;
  } catch (err) {
    console.warn(
      `[AI Governance] Could not load published AI config (${err.message}); falling back to built-in v1 baseline.`,
    );
    cachedPublishedConfig = { ...BASELINE_AI_CONFIG, source: "fallback" };
    cachedAt = now;
    return cachedPublishedConfig;
  }
}

async function listConfigs() {
  const [configsRes, simulationsRes] = await Promise.all([
    query(
      `SELECT c.*,
              rb.version_number AS rolled_back_from_version_number
       FROM ai_engine_configs c
       LEFT JOIN ai_engine_configs rb ON rb.id = c.rolled_back_from_version_id
       ORDER BY c.version_number DESC`,
    ),
    query(
      `SELECT id, config_id, config_version, config_hash, model_key,
              sample_size, metrics, results_preview, created_by_email, created_at
       FROM ai_simulation_runs
       ORDER BY created_at DESC
       LIMIT 20`,
    ),
  ]);

  return {
    configs: configsRes.rows,
    simulations: simulationsRes.rows,
  };
}

async function findConfigById(configId, dbClient = null) {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  try {
    const res = await exec(
      `SELECT * FROM ai_engine_configs WHERE id = $1`,
      [configId],
    );
    return res.rows[0] || null;
  } catch (err) {
    if (err.code === "22P02") return null;
    throw err;
  }
}

async function createDraft(
  { name, modelKey, weights, reason, adminUser },
  dbClient,
) {
  const cleanName = String(name || "").trim();
  if (!cleanName || cleanName.length > 150) {
    throw new ApiError(
      "Configuration name is required and must be 150 characters or fewer",
      400,
    );
  }
  const validModel = validateModelKey(modelKey);
  const { weights: validWeights, baseTotal, bonusWeight } =
    validateAndNormalizeWeights(weights);
  const configHash = computeConfigHash({
    modelKey: validModel,
    weights: validWeights,
  });

  // Serialize version number allocation
  const maxRes = await dbClient.query(
    `SELECT COALESCE(MAX(version_number), 0)::int AS max_ver
     FROM ai_engine_configs`,
  );
  const nextVersion = Number(maxRes.rows[0]?.max_ver || 0) + 1;

  const res = await dbClient.query(
    `INSERT INTO ai_engine_configs (
       version_number, name, status, model_key, weights, base_total, bonus_weight,
       config_hash, created_by_admin_id, created_by_email, reason
     )
     VALUES ($1, $2, 'draft', $3, $4::jsonb, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      nextVersion,
      cleanName,
      validModel,
      JSON.stringify(validWeights),
      baseTotal,
      bonusWeight,
      configHash,
      adminUser?.id || null,
      adminUser?.email || null,
      reason,
    ],
  );
  return res.rows[0];
}

async function updateDraft(
  { configId, name, modelKey, weights, reason },
  dbClient,
) {
  const lockRes = await dbClient.query(
    `SELECT * FROM ai_engine_configs WHERE id = $1 FOR UPDATE`,
    [configId],
  );
  const existing = lockRes.rows[0];
  if (!existing) return { notFound: true };

  if (existing.status === "published" || existing.status === "archived") {
    throw new ApiError(
      `Cannot edit a ${existing.status} configuration; create a new draft instead`,
      409,
    );
  }

  const nextName =
    name !== undefined ? String(name || "").trim() : existing.name;
  if (!nextName || nextName.length > 150) {
    throw new ApiError(
      "Configuration name must be non-empty and 150 characters or fewer",
      400,
    );
  }

  const nextModel =
    modelKey !== undefined ? validateModelKey(modelKey) : existing.model_key;
  const { weights: nextWeights, baseTotal, bonusWeight } =
    weights !== undefined
      ? validateAndNormalizeWeights(weights)
      : validateAndNormalizeWeights(existing.weights);

  const nextHash = computeConfigHash({
    modelKey: nextModel,
    weights: nextWeights,
  });

  // Any edit resets status to 'draft' and invalidates prior simulation & second approval
  const res = await dbClient.query(
    `UPDATE ai_engine_configs
     SET name = $1,
         model_key = $2,
         weights = $3::jsonb,
         base_total = $4,
         bonus_weight = $5,
         config_hash = $6,
         status = 'draft',
         simulation_hash = NULL,
         last_simulated_at = NULL,
         last_simulation_summary = NULL,
         approved_by_admin_id = NULL,
         approved_by_email = NULL,
         approved_at = NULL,
         reason = $7,
         updated_at = NOW()
     WHERE id = $8
     RETURNING *`,
    [
      nextName,
      nextModel,
      JSON.stringify(nextWeights),
      baseTotal,
      bonusWeight,
      nextHash,
      reason,
      existing.id,
    ],
  );

  return {
    previous: existing,
    updated: res.rows[0],
  };
}

async function recordSimulationResult(
  { configId, expectedHash, sampleSize, metrics, resultsPreview, adminUser },
  dbClient,
) {
  const lockRes = await dbClient.query(
    `SELECT * FROM ai_engine_configs WHERE id = $1 FOR UPDATE`,
    [configId],
  );
  const existing = lockRes.rows[0];
  if (!existing) return { notFound: true };

  if (!["draft", "simulated"].includes(existing.status)) {
    throw new ApiError(
      `Only draft or simulated configs can run simulations (current status: '${existing.status}')`,
      409,
    );
  }
  if (existing.config_hash !== expectedHash) {
    throw new ApiError(
      "Configuration changed during simulation; please re-run simulation",
      409,
    );
  }

  const updRes = await dbClient.query(
    `UPDATE ai_engine_configs
     SET status = 'simulated',
         simulation_hash = $1,
         last_simulated_at = NOW(),
         last_simulation_summary = $2::jsonb,
         approved_by_admin_id = NULL,
         approved_by_email = NULL,
         approved_at = NULL,
         updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [existing.config_hash, JSON.stringify(metrics), existing.id],
  );

  const runRes = await dbClient.query(
    `INSERT INTO ai_simulation_runs (
       config_id, config_version, config_hash, model_key, sample_size,
       metrics, results_preview, created_by_admin_id, created_by_email
     )
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9)
     RETURNING *`,
    [
      existing.id,
      Number(existing.version_number),
      existing.config_hash,
      existing.model_key,
      sampleSize,
      JSON.stringify(metrics),
      JSON.stringify(resultsPreview),
      adminUser?.id || null,
      adminUser?.email || null,
    ],
  );

  return {
    previous: existing,
    updated: updRes.rows[0],
    simulationRun: runRes.rows[0],
  };
}

function assertSimulationReadyForPublish(configRow) {
  if (configRow.status !== "simulated") {
    throw new ApiError(
      `Configuration must be simulated before publishing (current status: '${configRow.status}')`,
      409,
    );
  }

  const expectedHash = computeConfigHash({
    modelKey: configRow.model_key,
    weights: configRow.weights,
  });

  if (
    !configRow.simulation_hash ||
    configRow.simulation_hash !== expectedHash ||
    configRow.config_hash !== expectedHash
  ) {
    throw new ApiError(
      "Simulation hash does not match current weights/model; please run a fresh simulation",
      409,
    );
  }

  if (!configRow.last_simulated_at) {
    throw new ApiError(
      "Simulation timestamp missing; please run a fresh simulation",
      409,
    );
  }

  const simAgeMs = Date.now() - new Date(configRow.last_simulated_at).getTime();
  const maxAgeMs = SIMULATION_FRESHNESS_HOURS * 60 * 60 * 1000;
  if (!Number.isFinite(simAgeMs) || simAgeMs > maxAgeMs) {
    throw new ApiError(
      `Simulation is stale (older than ${SIMULATION_FRESHNESS_HOURS} hours); run a new simulation before publishing`,
      409,
    );
  }
}

async function approveConfig({ configId, adminUser }, dbClient) {
  const lockRes = await dbClient.query(
    `SELECT * FROM ai_engine_configs WHERE id = $1 FOR UPDATE`,
    [configId],
  );
  const existing = lockRes.rows[0];
  if (!existing) return { notFound: true };

  assertSimulationReadyForPublish(existing);

  if (
    existing.created_by_admin_id &&
    String(existing.created_by_admin_id) === String(adminUser?.id)
  ) {
    throw new ApiError(
      "Self-approval is forbidden: another admin must approve this configuration",
      403,
    );
  }

  const updRes = await dbClient.query(
    `UPDATE ai_engine_configs
     SET approved_by_admin_id = $1,
         approved_by_email = $2,
         approved_at = NOW(),
         updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [adminUser?.id || null, adminUser?.email || null, existing.id],
  );

  return {
    previous: existing,
    updated: updRes.rows[0],
  };
}

async function publishConfig({ configId, reason, adminUser }, dbClient) {
  // Lock both the currently published config and target config in deterministic order
  const lockRes = await dbClient.query(
    `SELECT *
     FROM ai_engine_configs
     WHERE status = 'published' OR id = $1
     ORDER BY id ASC
     FOR UPDATE`,
    [configId],
  );

  const target = lockRes.rows.find((r) => String(r.id) === String(configId));
  if (!target) return { notFound: true };

  if (target.status === "published") {
    throw new ApiError("Configuration is already published", 409);
  }

  assertSimulationReadyForPublish(target);

  if (isSecondApproverRequired()) {
    if (!target.approved_by_admin_id || !target.approved_at) {
      throw new ApiError(
        "Second-approver sign-off is required before publishing this configuration",
        409,
      );
    }
    if (
      new Date(target.approved_at).getTime() <
      new Date(target.last_simulated_at).getTime()
    ) {
      throw new ApiError(
        "Second approval must occur after the latest simulation",
        409,
      );
    }
    if (
      target.created_by_admin_id &&
      String(target.approved_by_admin_id) === String(target.created_by_admin_id)
    ) {
      throw new ApiError(
        "Second approver must be different from the draft creator",
        403,
      );
    }
    if (String(target.approved_by_admin_id) === String(adminUser?.id)) {
      throw new ApiError(
        "Publisher must be different from the approving admin when two-person approval is enabled",
        403,
      );
    }
  }

  const currentPublished = lockRes.rows.find(
    (r) => r.status === "published" && String(r.id) !== String(target.id),
  );

  if (currentPublished) {
    await dbClient.query(
      `UPDATE ai_engine_configs
       SET status = 'archived',
           updated_at = NOW()
       WHERE id = $1`,
      [currentPublished.id],
    );
  }

  const pubRes = await dbClient.query(
    `UPDATE ai_engine_configs
     SET status = 'published',
         published_by_admin_id = $1,
         published_by_email = $2,
         published_at = NOW(),
         reason = $3,
         updated_at = NOW()
     WHERE id = $4
     RETURNING *`,
    [adminUser?.id || null, adminUser?.email || null, reason, target.id],
  );

  return {
    previousPublished: currentPublished || null,
    previousTarget: target,
    published: pubRes.rows[0],
  };
}

async function rollbackToConfig({ sourceConfigId, reason, adminUser }, dbClient) {
  const lockRes = await dbClient.query(
    `SELECT *
     FROM ai_engine_configs
     WHERE status = 'published' OR id = $1
     ORDER BY id ASC
     FOR UPDATE`,
    [sourceConfigId],
  );

  const source = lockRes.rows.find(
    (r) => String(r.id) === String(sourceConfigId),
  );
  if (!source) return { notFound: true };

  if (source.status === "published") {
    throw new ApiError("Selected version is already the active published config", 409);
  }

  const validModel = validateModelKey(source.model_key);
  const { weights: validWeights, baseTotal, bonusWeight } =
    validateAndNormalizeWeights(source.weights);
  const configHash = computeConfigHash({
    modelKey: validModel,
    weights: validWeights,
  });

  const currentPublished = lockRes.rows.find((r) => r.status === "published");
  if (currentPublished) {
    await dbClient.query(
      `UPDATE ai_engine_configs
       SET status = 'archived',
           updated_at = NOW()
       WHERE id = $1`,
      [currentPublished.id],
    );
  }

  const maxRes = await dbClient.query(
    `SELECT COALESCE(MAX(version_number), 0)::int AS max_ver
     FROM ai_engine_configs`,
  );
  const nextVersion = Number(maxRes.rows[0]?.max_ver || 0) + 1;

  const baseName = source.name.replace(/\s*\(Rollback from v\d+\)$/i, "").trim();
  const rollbackName = `${baseName} (Rollback from v${source.version_number})`.slice(
    0,
    150,
  );

  const insRes = await dbClient.query(
    `INSERT INTO ai_engine_configs (
       version_number, name, status, model_key, weights, base_total, bonus_weight,
       config_hash, created_by_admin_id, created_by_email,
       published_by_admin_id, published_by_email, published_at,
       rolled_back_from_version_id, reason
     )
     VALUES ($1, $2, 'published', $3, $4::jsonb, $5, $6, $7, $8, $9, $8, $9, NOW(), $10, $11)
     RETURNING *`,
    [
      nextVersion,
      rollbackName,
      validModel,
      JSON.stringify(validWeights),
      baseTotal,
      bonusWeight,
      configHash,
      adminUser?.id || null,
      adminUser?.email || null,
      source.id,
      reason,
    ],
  );

  return {
    previousPublished: currentPublished || null,
    sourceConfig: source,
    published: insRes.rows[0],
  };
}

module.exports = {
  CONFIG_CACHE_TTL_MS,
  invalidatePublishedConfigCache,
  formatConfigSnapshot,
  getPublishedConfigWithFallback,
  listConfigs,
  findConfigById,
  createDraft,
  updateDraft,
  recordSimulationResult,
  assertSimulationReadyForPublish,
  approveConfig,
  publishConfig,
  rollbackToConfig,
};
