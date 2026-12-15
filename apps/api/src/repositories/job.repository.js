const { query } = require("../config/db");
const {
  normalizeTaxonomyValues,
} = require("../services/taxonomyNormalization.service");

const UPDATABLE_FIELDS = {
  title: "title",
  location: "location",
  city: "city",
  workType: "work_type",
  workMode: "work_mode",
  salaryMin: "salary_min",
  salaryMax: "salary_max",
  institutionType: "institution_type",
  languages: "languages",
  culture: "culture",
  healthPriorities: "health_priorities",
  description: "description",
  isActive: "is_active",
};

const SORT_OPTIONS = {
  newest: "j.created_at DESC",
  oldest: "j.created_at ASC",
  salaryHigh: "j.salary_max DESC NULLS LAST",
  salaryLow: "j.salary_min ASC NULLS LAST",
};

const findById = async (jobId) => {
  const result = await query(`SELECT * FROM jobs WHERE id = $1`, [jobId]);
  return result.rows[0] || null;
};

const PUBLIC_JOB_COLUMNS = `
  j.id,
  j.title,
  j.location,
  j.city,
  j.work_type,
  j.work_mode,
  j.salary_min,
  j.salary_max,
  j.institution_type,
  j.languages,
  j.culture,
  j.health_priorities,
  j.description,
  j.is_active,
  j.created_at,
  j.updated_at,
  ep.company_name,
  COALESCE(ep.verification_status, 'unverified') AS verification_status
`;

const findActiveById = async (jobId) => {
  const result = await query(
    `SELECT ${PUBLIC_JOB_COLUMNS}
     FROM jobs j
     JOIN users u ON u.id = j.employer_id
     LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
     WHERE j.id = $1 AND j.is_active = true AND COALESCE(u.is_suspended, false) = false`,
    [jobId],
  );
  return result.rows[0] || null;
};

const getAvailableCities = async () => {
  const result = await query(
    `SELECT DISTINCT TRIM(j.city) AS city
     FROM jobs j
     JOIN users u ON u.id = j.employer_id
     WHERE j.is_active = true
       AND COALESCE(u.is_suspended, false) = false
       AND j.city IS NOT NULL
       AND TRIM(j.city) <> ''
     ORDER BY city ASC`,
  );
  return result.rows.map((row) => row.city);
};

const findAllActive = async ({
  city,
  location,
  lng,
  lat,
  radiusKm,
  includeRemote,
  workType,
  workMode,
  institutionType,
  keyword,
  salaryMin,
  salaryMax,
  sort = "newest",
  page = 1,
  limit = 10,
} = {}) => {
  const whereClauses = [`j.is_active = true`, `COALESCE(u.is_suspended, false) = false`];
  const params = [];

  if (keyword && String(keyword).trim() !== "") {
    params.push(`%${String(keyword).trim()}%`);
    whereClauses.push(
      `(j.title ILIKE $${params.length} OR j.description ILIKE $${params.length} OR ep.company_name ILIKE $${params.length})`,
    );
  }

  // Location filtering: Pure-SQL Haversine radius search OR exact city match (+ optional remote jobs)
  const locationConditions = [];

  if (
    lng !== undefined &&
    lat !== undefined &&
    radiusKm !== undefined &&
    radiusKm !== ""
  ) {
    const centerLng = Number(lng);
    const centerLat = Number(lat);
    const radius = Number(radiusKm);

    // Fast degree bounding box so Postgres can use idx_jobs_lat_lng before exact Haversine math
    const latDelta = radius / 111.32;
    const lngDelta = radius / (111.32 * Math.cos((centerLat * Math.PI) / 180));

    params.push(
      centerLat - latDelta,
      centerLat + latDelta,
      centerLng - lngDelta,
      centerLng + lngDelta,
      centerLat,
      centerLng,
      radius,
    );

    const pMinLat = params.length - 6;
    const pMaxLat = params.length - 5;
    const pMinLng = params.length - 4;
    const pMaxLng = params.length - 3;
    const pLat = params.length - 2;
    const pLng = params.length - 1;
    const pRadius = params.length;

    locationConditions.push(
      `(
        j.lat IS NOT NULL AND j.lng IS NOT NULL
        AND j.lat BETWEEN $${pMinLat} AND $${pMaxLat}
        AND j.lng BETWEEN $${pMinLng} AND $${pMaxLng}
        AND (
          6371 * ACOS(
            LEAST(1.0, GREATEST(-1.0,
              COS(RADIANS($${pLat})) * COS(RADIANS(j.lat)) *
              COS(RADIANS(j.lng) - RADIANS($${pLng})) +
              SIN(RADIANS($${pLat})) * SIN(RADIANS(j.lat))
            ))
          )
        ) <= $${pRadius}
      )`,
    );
  } else if (city) {
    params.push(city.trim().toLowerCase());
    locationConditions.push(`LOWER(TRIM(j.city)) = $${params.length}`);
  } else if (location) {
    params.push(location);
    locationConditions.push(`j.location ILIKE $${params.length}`);
  }

  if (locationConditions.length > 0) {
    if (includeRemote === "true" || includeRemote === true) {
      whereClauses.push(
        `(${locationConditions[0]} OR LOWER(TRIM(j.work_mode)) = 'remote')`,
      );
    } else {
      whereClauses.push(locationConditions[0]);
    }
  }

  if (workType) {
    params.push(String(workType).trim());
    whereClauses.push(`LOWER(TRIM(j.work_type)) = LOWER(TRIM($${params.length}))`);
  }

  if (workMode) {
    params.push(String(workMode).trim());
    whereClauses.push(`LOWER(TRIM(j.work_mode)) = LOWER(TRIM($${params.length}))`);
  }

  if (institutionType) {
    params.push(String(institutionType).trim());
    whereClauses.push(
      `LOWER(TRIM(j.institution_type)) = LOWER(TRIM($${params.length}))`,
    );
  }

  if (salaryMin !== undefined && salaryMin !== "") {
    params.push(Number(salaryMin));
    whereClauses.push(`j.salary_max >= $${params.length}`);
  }

  if (salaryMax !== undefined && salaryMax !== "") {
    params.push(Number(salaryMax));
    whereClauses.push(`j.salary_min <= $${params.length}`);
  }

  const whereSql = whereClauses.join(" AND ");

  const countResult = await query(
    `SELECT COUNT(*)::int AS total
     FROM jobs j
     LEFT JOIN users u ON u.id = j.employer_id
     LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
     WHERE ${whereSql}`,
    params,
  );
  const total = countResult.rows[0].total;

  const orderBy = SORT_OPTIONS[sort] || SORT_OPTIONS.newest;

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const offset = (safePage - 1) * safeLimit;

  params.push(safeLimit, offset);
  const dataSql = `
    SELECT ${PUBLIC_JOB_COLUMNS}
    FROM jobs j
    LEFT JOIN users u ON u.id = j.employer_id
    LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
    WHERE ${whereSql}
    ORDER BY ${orderBy}
    LIMIT $${params.length - 1} OFFSET $${params.length}
  `;

  const result = await query(dataSql, params);

  return {
    jobs: result.rows,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit),
    },
  };
};

const EMPLOYER_STATUS_FILTERS = {
  open: "j.is_active = true",
  closed: "j.is_active = false",
};

const findActiveByEmployer = async (
  employerId,
  { page = 1, limit = 10, status = "open" } = {},
) => {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const offset = (safePage - 1) * safeLimit;
  const normalizedStatus = String(status || "open").toLowerCase();
  const statusClause =
    normalizedStatus === "all"
      ? null
      : EMPLOYER_STATUS_FILTERS[normalizedStatus] || EMPLOYER_STATUS_FILTERS.open;

  const whereSql = statusClause
    ? `j.employer_id = $1 AND ${statusClause}`
    : `j.employer_id = $1`;

  const [dataRes, countRes] = await Promise.all([
    query(
      `SELECT j.*,
              COUNT(a.id)::int AS applicant_count
       FROM jobs j
       LEFT JOIN applications a ON a.job_id = j.id
       WHERE ${whereSql}
       GROUP BY j.id
       ORDER BY j.created_at DESC
       LIMIT $2 OFFSET $3`,
      [employerId, safeLimit, offset],
    ),
    query(
      `SELECT COUNT(*)::int AS total
       FROM jobs j
       WHERE ${whereSql}`,
      [employerId],
    ),
  ]);

  const total = countRes.rows[0].total;

  return {
    jobs: dataRes.rows,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit),
    },
  };
};

const create = async (employerId, jobData) => {
  const {
    title,
    location,
    city,
    coordinates, // [lng, lat]
    workType,
    workMode,
    salaryMin,
    salaryMax,
    institutionType,
    languages,
    culture,
    healthPriorities,
    description,
  } = jobData;

  const lng =
    Array.isArray(coordinates) && coordinates.length === 2
      ? Number(coordinates[0])
      : null;
  const lat =
    Array.isArray(coordinates) && coordinates.length === 2
      ? Number(coordinates[1])
      : null;

  const normalizedTax = Array.isArray(languages)
    ? await normalizeTaxonomyValues({ languages })
    : { languages };
  const normalizedLanguages = normalizedTax.languages;

  const result = await query(
    `INSERT INTO jobs
       (employer_id, title, location, city, lng, lat, work_type, work_mode, salary_min, salary_max,
        institution_type, languages, culture, health_priorities, description)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     RETURNING *`,
    [
      employerId,
      title,
      location,
      city,
      lng,
      lat,
      workType,
      workMode,
      salaryMin,
      salaryMax,
      institutionType,
      normalizedLanguages,
      culture,
      healthPriorities,
      description,
    ],
  );
  return result.rows[0];
};

const updateById = async (jobId, updates) => {
  const normalizedUpdates = { ...updates };
  if (Array.isArray(normalizedUpdates.languages)) {
    const normalizedTax = await normalizeTaxonomyValues({
      languages: normalizedUpdates.languages,
    });
    normalizedUpdates.languages = normalizedTax.languages;
  }

  const params = [];
  const setClauses = [];

  for (const [key, value] of Object.entries(normalizedUpdates)) {
    if (UPDATABLE_FIELDS[key]) {
      params.push(value);
      setClauses.push(`${UPDATABLE_FIELDS[key]} = $${params.length}`);
    }
  }

  if (
    Array.isArray(normalizedUpdates.coordinates) &&
    normalizedUpdates.coordinates.length === 2
  ) {
    params.push(
      Number(normalizedUpdates.coordinates[0]),
      Number(normalizedUpdates.coordinates[1]),
    );
    setClauses.push(`lng = $${params.length - 1}, lat = $${params.length}`);
  }

  if (setClauses.length === 0) {
    return null;
  }

  params.push(jobId);
  const sql = `UPDATE jobs
               SET ${setClauses.join(", ")}, updated_at = NOW()
               WHERE id = $${params.length}
               RETURNING *`;

  const result = await query(sql, params);
  return result.rows[0] || null;
};

const softDelete = async (jobId) => {
  await query(
    `UPDATE jobs
     SET is_active = false, updated_at = NOW()
     WHERE id = $1`,
    [jobId],
  );
};

const findLatestActiveByEmployer = async (employerId) => {
  const result = await query(
    `SELECT * FROM jobs
     WHERE employer_id = $1 AND is_active = true
     ORDER BY created_at DESC
     LIMIT 1`,
    [employerId],
  );
  return result.rows[0] || null;
};

module.exports = {
  findById,
  findActiveById,
  getAvailableCities,
  findAllActive,
  findActiveByEmployer,
  create,
  updateById,
  softDelete,
  findLatestActiveByEmployer,
};
