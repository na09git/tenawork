const { query } = require("../config/db");

const UPDATABLE_FIELDS = {
  title: "title",
  location: "location",
  city: "city",
  workType: "work_type",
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
  newest: "created_at DESC",
  oldest: "created_at ASC",
  salaryHigh: "salary_max DESC NULLS LAST",
  salaryLow: "salary_min ASC NULLS LAST",
};

const findById = async (jobId) => {
  const result = await query(`SELECT * FROM jobs WHERE id = $1`, [jobId]);
  return result.rows[0] || null;
};

const findActiveById = async (jobId) => {
  const result = await query(
    `SELECT * FROM jobs WHERE id = $1 AND is_active = true`,
    [jobId],
  );
  return result.rows[0] || null;
};

const getAvailableCities = async () => {
  const result = await query(
    `SELECT DISTINCT TRIM(city) AS city
     FROM jobs
     WHERE is_active = true AND city IS NOT NULL AND TRIM(city) <> ''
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
  institutionType,
  keyword,
  salaryMin,
  salaryMax,
  sort = "newest",
  page = 1,
  limit = 10,
} = {}) => {
  const whereClauses = [`is_active = true`];
  const params = [];

  if (keyword) {
    params.push(`%${keyword}%`);
    whereClauses.push(`title ILIKE $${params.length}`);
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
        lat IS NOT NULL AND lng IS NOT NULL
        AND lat BETWEEN $${pMinLat} AND $${pMaxLat}
        AND lng BETWEEN $${pMinLng} AND $${pMaxLng}
        AND (
          6371 * ACOS(
            LEAST(1.0, GREATEST(-1.0,
              COS(RADIANS($${pLat})) * COS(RADIANS(lat)) *
              COS(RADIANS(lng) - RADIANS($${pLng})) +
              SIN(RADIANS($${pLat})) * SIN(RADIANS(lat))
            ))
          )
        ) <= $${pRadius}
      )`,
    );
  } else if (city) {
    params.push(city.trim().toLowerCase());
    locationConditions.push(`LOWER(TRIM(city)) = $${params.length}`);
  } else if (location) {
    params.push(location);
    locationConditions.push(`location ILIKE $${params.length}`);
  }

  if (locationConditions.length > 0) {
    if (includeRemote === "true" || includeRemote === true) {
      whereClauses.push(`(${locationConditions[0]} OR work_type = 'REMOTE')`);
    } else {
      whereClauses.push(locationConditions[0]);
    }
  }

  if (workType) {
    params.push(workType);
    whereClauses.push(`work_type = $${params.length}`);
  }

  if (institutionType) {
    params.push(institutionType);
    whereClauses.push(`institution_type = $${params.length}`);
  }

  if (salaryMin !== undefined && salaryMin !== "") {
    params.push(Number(salaryMin));
    whereClauses.push(`salary_max >= $${params.length}`);
  }

  if (salaryMax !== undefined && salaryMax !== "") {
    params.push(Number(salaryMax));
    whereClauses.push(`salary_min <= $${params.length}`);
  }

  const whereSql = whereClauses.join(" AND ");

  const countResult = await query(
    `SELECT COUNT(*)::int AS total FROM jobs WHERE ${whereSql}`,
    params,
  );
  const total = countResult.rows[0].total;

  const orderBy = SORT_OPTIONS[sort] || SORT_OPTIONS.newest;

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const offset = (safePage - 1) * safeLimit;

  params.push(safeLimit, offset);
  const dataSql = `
    SELECT * FROM jobs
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

const findActiveByEmployer = async (
  employerId,
  { page = 1, limit = 10 } = {},
) => {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const offset = (safePage - 1) * safeLimit;

  const [dataRes, countRes] = await Promise.all([
    query(
      `SELECT j.*,
              COUNT(a.id)::int AS applicant_count
       FROM jobs j
       LEFT JOIN applications a ON a.job_id = j.id
       WHERE j.employer_id = $1 AND j.is_active = true
       GROUP BY j.id
       ORDER BY j.created_at DESC
       LIMIT $2 OFFSET $3`,
      [employerId, safeLimit, offset],
    ),
    query(
      `SELECT COUNT(*)::int AS total
       FROM jobs
       WHERE employer_id = $1 AND is_active = true`,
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

  const result = await query(
    `INSERT INTO jobs
       (employer_id, title, location, city, lng, lat, work_type, salary_min, salary_max,
        institution_type, languages, culture, health_priorities, description)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     RETURNING *`,
    [
      employerId,
      title,
      location,
      city,
      lng,
      lat,
      workType,
      salaryMin,
      salaryMax,
      institutionType,
      languages,
      culture,
      healthPriorities,
      description,
    ],
  );
  return result.rows[0];
};

const updateById = async (jobId, updates) => {
  const params = [];
  const setClauses = [];

  for (const [key, value] of Object.entries(updates)) {
    if (UPDATABLE_FIELDS[key]) {
      params.push(value);
      setClauses.push(`${UPDATABLE_FIELDS[key]} = $${params.length}`);
    }
  }

  if (Array.isArray(updates.coordinates) && updates.coordinates.length === 2) {
    params.push(Number(updates.coordinates[0]), Number(updates.coordinates[1]));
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
