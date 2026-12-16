const { query } = require("../config/db");
const { sanitizeAuditSnapshot } = require("../services/auditService");
const {
  EXPIRING_SOON_DAYS,
  SLA_HOURS,
} = require("../constants/verificationWorkflow");

const OVERVIEW_CACHE_TTL_MS = 30 * 1000;
const overviewCache = new Map();

function invalidateOverviewCache() {
  overviewCache.clear();
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

function computeRateMetric(numerator, denominator) {
  const num = Number(numerator || 0);
  const den = Number(denominator || 0);
  return {
    numerator: num,
    denominator: den,
    percentage: den > 0 ? round1((num / den) * 100) : null,
  };
}

async function queryVerificationsSection() {
  const queueStatuses = ["submitted", "in_review", "needs_more_info"];
  const sql = `
    WITH combined AS (
      SELECT 'EMPLOYEE'::text AS role,
             verification_status,
             submitted_at,
             verified_at,
             license_expiry_date
      FROM employee_profiles
      UNION ALL
      SELECT 'EMPLOYER'::text AS role,
             verification_status,
             submitted_at,
             verified_at,
             NULL::date AS license_expiry_date
      FROM employer_profiles
    )
    SELECT
      COUNT(*) FILTER (WHERE verification_status = ANY($1::text[]))::int AS queue_depth,
      COUNT(*) FILTER (WHERE verification_status = 'submitted')::int AS submitted_count,
      COUNT(*) FILTER (WHERE verification_status = 'in_review')::int AS in_review_count,
      COUNT(*) FILTER (WHERE verification_status = 'needs_more_info')::int AS needs_more_info_count,
      COUNT(*) FILTER (WHERE role = 'EMPLOYEE' AND verification_status = ANY($1::text[]))::int AS employee_queued,
      COUNT(*) FILTER (WHERE role = 'EMPLOYER' AND verification_status = ANY($1::text[]))::int AS employer_queued,
      COUNT(*) FILTER (
        WHERE verification_status = ANY($1::text[])
          AND submitted_at IS NOT NULL
          AND submitted_at <= NOW() - ($2 * INTERVAL '1 hour')
      )::int AS sla_breaches,
      COUNT(*) FILTER (
        WHERE verification_status = 'approved'
          AND verified_at IS NOT NULL
          AND verified_at >= NOW() - INTERVAL '90 days'
      )::int AS approved_last_90d,
      PERCENTILE_CONT(0.5) WITHIN GROUP (
        ORDER BY EXTRACT(EPOCH FROM (verified_at - submitted_at)) / 3600.0
      ) FILTER (
        WHERE verification_status = 'approved'
          AND verified_at IS NOT NULL
          AND submitted_at IS NOT NULL
          AND verified_at >= submitted_at
          AND verified_at >= NOW() - INTERVAL '90 days'
      ) AS median_hours_to_verify,
      COUNT(*) FILTER (
        WHERE verification_status = 'approved'
          AND license_expiry_date IS NOT NULL
          AND license_expiry_date >= CURRENT_DATE
          AND license_expiry_date <= CURRENT_DATE + ($3 * INTERVAL '1 day')
      )::int AS expiring_soon_count,
      COUNT(*) FILTER (WHERE verification_status = 'expired')::int AS expired_count
    FROM combined
  `;

  const res = await query(sql, [queueStatuses, SLA_HOURS, EXPIRING_SOON_DAYS]);
  const row = res.rows[0] || {};
  const rawMedian = row.median_hours_to_verify;
  const medianHours =
    rawMedian !== null && rawMedian !== undefined && Number.isFinite(Number(rawMedian))
      ? round1(Number(rawMedian))
      : null;

  return {
    slaHours: SLA_HOURS,
    expiringSoonDays: EXPIRING_SOON_DAYS,
    statusesChecked: queueStatuses,
    queueDepth: Number(row.queue_depth || 0),
    submittedCount: Number(row.submitted_count || 0),
    inReviewCount: Number(row.in_review_count || 0),
    needsMoreInfoCount: Number(row.needs_more_info_count || 0),
    employeeQueued: Number(row.employee_queued || 0),
    employerQueued: Number(row.employer_queued || 0),
    slaBreaches: Number(row.sla_breaches || 0),
    approvedLast90Days: Number(row.approved_last_90d || 0),
    medianTimeToVerifyHours: medianHours,
    expiringSoonCount: Number(row.expiring_soon_count || 0),
    expiredCount: Number(row.expired_count || 0),
  };
}

async function queryUsersSection() {
  const [usersRes, previewRes] = await Promise.all([
    query(`
      SELECT
        COUNT(*) FILTER (WHERE role = 'EMPLOYEE')::int AS total_employees,
        COUNT(*) FILTER (WHERE role = 'EMPLOYER')::int AS total_employers,
        COUNT(*) FILTER (
          WHERE role IN ('EMPLOYEE', 'EMPLOYER')
            AND COALESCE(is_suspended, false) = true
        )::int AS suspended_accounts
      FROM users
    `),
    query(`
      SELECT COUNT(*)::int AS active_support_previews
      FROM admin_impersonation_sessions
      WHERE ended_at IS NULL
        AND expires_at > NOW()
    `),
  ]);

  const uRow = usersRes.rows[0] || {};
  const pRow = previewRes.rows[0] || {};

  return {
    totalEmployees: Number(uRow.total_employees || 0),
    totalEmployers: Number(uRow.total_employers || 0),
    suspendedAccounts: Number(uRow.suspended_accounts || 0),
    activeSupportPreviews: Number(pRow.active_support_previews || 0),
  };
}

async function queryMarketplaceSection() {
  const [jobsRes, appsRes] = await Promise.all([
    query(`
      SELECT
        COUNT(*)::int AS total_jobs_all,
        COUNT(*) FILTER (WHERE j.is_active = true)::int AS active_jobs,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1
            FROM applications a
            JOIN users pro_u ON pro_u.id = a.professional_id
            WHERE a.job_id = j.id
              AND a.status = 'ACCEPTED'
              AND COALESCE(pro_u.is_suspended, false) = false
          )
        )::int AS filled_jobs_all,
        COUNT(*) FILTER (
          WHERE j.created_at >= NOW() - INTERVAL '30 days'
        )::int AS total_jobs_30d,
        COUNT(*) FILTER (
          WHERE j.created_at >= NOW() - INTERVAL '30 days'
            AND EXISTS (
              SELECT 1
              FROM applications a
              JOIN users pro_u ON pro_u.id = a.professional_id
              WHERE a.job_id = j.id
                AND a.status = 'ACCEPTED'
                AND COALESCE(pro_u.is_suspended, false) = false
            )
        )::int AS filled_jobs_30d
      FROM jobs j
      JOIN users emp_u ON emp_u.id = j.employer_id
      WHERE COALESCE(emp_u.is_suspended, false) = false
    `),
    query(`
      SELECT
        COUNT(*)::int AS total_apps_all,
        COUNT(*) FILTER (
          WHERE a.status IN ('SHORTLISTED', 'ACCEPTED')
        )::int AS shortlisted_apps_all,
        COUNT(*) FILTER (
          WHERE a.applied_at >= NOW() - INTERVAL '30 days'
        )::int AS total_apps_30d,
        COUNT(*) FILTER (
          WHERE a.applied_at >= NOW() - INTERVAL '30 days'
            AND a.status IN ('SHORTLISTED', 'ACCEPTED')
        )::int AS shortlisted_apps_30d
      FROM applications a
      JOIN jobs j ON j.id = a.job_id
      JOIN users emp_u ON emp_u.id = j.employer_id
      JOIN users pro_u ON pro_u.id = a.professional_id
      WHERE COALESCE(emp_u.is_suspended, false) = false
        AND COALESCE(pro_u.is_suspended, false) = false
    `),
  ]);

  const jRow = jobsRes.rows[0] || {};
  const aRow = appsRes.rows[0] || {};

  return {
    activeJobs: Number(jRow.active_jobs || 0),
    fillRateAllTime: computeRateMetric(jRow.filled_jobs_all, jRow.total_jobs_all),
    fillRateLast30Days: computeRateMetric(jRow.filled_jobs_30d, jRow.total_jobs_30d),
    shortlistRateAllTime: computeRateMetric(aRow.shortlisted_apps_all, aRow.total_apps_all),
    shortlistRateLast30Days: computeRateMetric(aRow.shortlisted_apps_30d, aRow.total_apps_30d),
  };
}

async function queryAiSection() {
  const [pubRes, simRes] = await Promise.all([
    query(`
      SELECT version_number, name, model_key, published_at
      FROM ai_engine_configs
      WHERE status = 'published'
      ORDER BY version_number DESC
      LIMIT 1
    `),
    query(`
      SELECT config_version, model_key, sample_size, metrics, created_at
      FROM ai_simulation_runs
      ORDER BY created_at DESC
      LIMIT 1
    `),
  ]);

  const pub = pubRes.rows[0] || null;
  const sim = simRes.rows[0] || null;
  const simMetrics = sim?.metrics || null;
  const sampleSize = Number(sim?.sample_size || 0);
  const above60After = Number(simMetrics?.thresholds?.above60After || 0);
  const above80After = Number(simMetrics?.thresholds?.above80After || 0);

  return {
    publishedConfig: pub
      ? {
          versionNumber: Number(pub.version_number),
          name: pub.name,
          modelKey: pub.model_key,
          publishedAt: pub.published_at,
        }
      : null,
    latestSimulation: sim
      ? {
          configVersion: Number(sim.config_version),
          modelKey: sim.model_key,
          simulatedAt: sim.created_at,
          sampleSize,
          avgScoreAfter:
            simMetrics?.avgScoreAfter !== undefined
              ? Number(simMetrics.avgScoreAfter)
              : null,
          above60Rate: computeRateMetric(above60After, sampleSize),
          above80Rate: computeRateMetric(above80After, sampleSize),
        }
      : null,
  };
}

async function queryTaxonomySection() {
  const res = await query(`
    SELECT
      COUNT(*)::int AS total_terms,
      COUNT(*) FILTER (WHERE status = 'active')::int AS active_terms,
      COUNT(*) FILTER (WHERE status = 'deprecated')::int AS deprecated_terms,
      COUNT(*) FILTER (WHERE status = 'merged')::int AS merged_terms
    FROM taxonomy_terms
  `);
  const row = res.rows[0] || {};
  return {
    totalTerms: Number(row.total_terms || 0),
    activeTerms: Number(row.active_terms || 0),
    deprecatedTerms: Number(row.deprecated_terms || 0),
    mergedTerms: Number(row.merged_terms || 0),
  };
}

const OVERVIEW_PII_KEYS = new Set([
  "email",
  "actor_email",
  "full_name",
  "company_name",
  "license_document_url",
  "degree_document_url",
  "target_email",
  "target_name",
]);

function scrubOverviewValue(value) {
  const base = sanitizeAuditSnapshot(value);
  if (base === null || base === undefined || typeof base !== "object") return base;
  if (Array.isArray(base)) return base.map(scrubOverviewValue);
  const out = {};
  for (const [k, v] of Object.entries(base)) {
    if (OVERVIEW_PII_KEYS.has(k.toLowerCase())) {
      out[k] = "[REDACTED]";
    } else {
      out[k] = scrubOverviewValue(v);
    }
  }
  return out;
}

async function queryAuditSection() {
  const res = await query(`
    SELECT id, actor_id, actor_role, admin_role,
           action, target_type, target_id, before_value, after_value,
           reason, created_at
    FROM audit_logs
    ORDER BY created_at DESC
    LIMIT 10
  `);
  return {
    events: (res.rows || []).map((row) => ({
      ...row,
      before_value: row.before_value ? scrubOverviewValue(row.before_value) : null,
      after_value: row.after_value ? scrubOverviewValue(row.after_value) : null,
    })),
  };
}

async function getAdminOverviewData(permissions = [], { bypassCache = false } = {}) {
  const permSet = new Set(Array.isArray(permissions) ? permissions : []);
  const cacheKey = Array.from(permSet).sort().join(",");
  const now = Date.now();

  if (!bypassCache && overviewCache.has(cacheKey)) {
    const cached = overviewCache.get(cacheKey);
    if (now - cached.cachedAt < OVERVIEW_CACHE_TTL_MS) {
      return cached.data;
    }
    overviewCache.delete(cacheKey);
  }

  const tasks = [];
  if (permSet.has("verifications:read")) {
    tasks.push({ key: "verifications", fn: queryVerificationsSection });
  }
  if (permSet.has("users:read")) {
    tasks.push({ key: "users", fn: queryUsersSection });
    tasks.push({ key: "marketplace", fn: queryMarketplaceSection });
  }
  if (permSet.has("ai:read")) {
    tasks.push({ key: "ai", fn: queryAiSection });
  }
  if (permSet.has("taxonomy:manage")) {
    tasks.push({ key: "taxonomy", fn: queryTaxonomySection });
  }
  if (permSet.has("audit:read")) {
    tasks.push({ key: "audit", fn: queryAuditSection });
  }

  const settled = await Promise.allSettled(tasks.map((t) => t.fn()));
  const sections = {};
  let hasError = false;

  tasks.forEach((task, idx) => {
    const outcome = settled[idx];
    if (outcome.status === "fulfilled") {
      sections[task.key] = outcome.value;
    } else {
      hasError = true;
      sections[task.key] = { error: true };
    }
  });

  const payload = {
    generatedAt: new Date().toISOString(),
    sections,
  };

  if (!hasError) {
    overviewCache.set(cacheKey, { cachedAt: now, data: payload });
  }

  return payload;
}

module.exports = {
  OVERVIEW_CACHE_TTL_MS,
  invalidateOverviewCache,
  getAdminOverviewData,
  queryVerificationsSection,
  queryUsersSection,
  queryMarketplaceSection,
  queryAiSection,
  queryTaxonomySection,
  queryAuditSection,
};
