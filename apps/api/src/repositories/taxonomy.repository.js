const { query } = require("../config/db");
const ApiError = require("../utils/apiError");

const TAXONOMY_CATEGORIES = Object.freeze([
  "specialty",
  "license_type",
  "language",
]);

const TAXONOMY_STATUSES = Object.freeze(["active", "deprecated", "merged"]);

function slugifyTerm(name) {
  const base = String(name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (base || "term").slice(0, 120);
}

function normalizeSynonyms(rawSynonyms, canonicalName = "") {
  const arr = Array.isArray(rawSynonyms)
    ? rawSynonyms
    : typeof rawSynonyms === "string"
      ? rawSynonyms.split(",")
      : [];

  const seen = new Set();
  const canonicalLower = String(canonicalName || "").trim().toLowerCase();
  if (canonicalLower) seen.add(canonicalLower);

  const out = [];
  for (const raw of arr) {
    const cleaned = String(raw || "").trim();
    const lower = cleaned.toLowerCase();
    if (!cleaned || seen.has(lower)) continue;
    seen.add(lower);
    out.push(cleaned);
  }
  return out;
}

function collectTermMatchLabels(term) {
  const set = new Set();
  const push = (v) => {
    const s = String(v || "").trim().toLowerCase();
    if (s) set.add(s);
  };
  push(term?.name);
  if (Array.isArray(term?.synonyms)) {
    for (const syn of term.synonyms) push(syn);
  }
  return Array.from(set);
}

function formatTermSnapshot(row) {
  if (!row) return null;
  return {
    id: row.id,
    category: row.category,
    slug: row.slug,
    name: row.name,
    synonyms: Array.isArray(row.synonyms) ? row.synonyms : [],
    status: row.status,
    merged_into_id: row.merged_into_id || null,
    version: row.version,
  };
}

function assertCategoryUniqueness({
  categoryTerms,
  excludeTermId = null,
  candidateName,
  candidateSynonyms = [],
}) {
  const nameLower = String(candidateName || "").trim().toLowerCase();
  const synLowers = candidateSynonyms.map((s) => s.toLowerCase());

  for (const existing of categoryTerms) {
    if (excludeTermId && String(existing.id) === String(excludeTermId)) {
      continue;
    }

    const existingLabels = new Set(collectTermMatchLabels(existing));
    if (existingLabels.has(nameLower)) {
      throw new ApiError(
        `A term or synonym '${candidateName}' already exists in this category`,
        409,
      );
    }

    for (const syn of candidateSynonyms) {
      if (existingLabels.has(syn.toLowerCase())) {
        throw new ApiError(
          `Synonym '${syn}' conflicts with an existing term or synonym in this category`,
          409,
        );
      }
    }
  }

  // Also ensure candidateSynonyms doesn't repeat itself (already normalized) or name
  if (synLowers.includes(nameLower)) {
    throw new ApiError("A term cannot list its own name as a synonym", 400);
  }
}

async function computeUsageCountsForTerm(term, dbClient = null) {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const labels = collectTermMatchLabels(term);
  if (labels.length === 0) {
    return {
      profileCount: 0,
      jobCount: term.category === "language" ? 0 : null,
    };
  }

  if (term.category === "specialty") {
    const res = await exec(
      `SELECT COUNT(*)::int AS cnt
       FROM employee_profiles
       WHERE LOWER(TRIM(COALESCE(clinical_specialty, ''))) = ANY($1::text[])`,
      [labels],
    );
    return {
      profileCount: res.rows[0]?.cnt || 0,
      jobCount: null, // jobs table has no specialty column
    };
  }

  if (term.category === "license_type") {
    const res = await exec(
      `SELECT COUNT(*)::int AS cnt
       FROM employee_profiles
       WHERE LOWER(TRIM(COALESCE(professional_license, ''))) = ANY($1::text[])`,
      [labels],
    );
    return {
      profileCount: res.rows[0]?.cnt || 0,
      jobCount: null, // jobs table has no license_type column
    };
  }

  if (term.category === "language") {
    const [profRes, jobRes] = await Promise.all([
      exec(
        `SELECT COUNT(*)::int AS cnt
         FROM employee_profiles
         WHERE EXISTS (
           SELECT 1 FROM unnest(COALESCE(languages, '{}')) AS lang
           WHERE LOWER(TRIM(lang)) = ANY($1::text[])
         )`,
        [labels],
      ),
      exec(
        `SELECT COUNT(*)::int AS cnt
         FROM jobs
         WHERE EXISTS (
           SELECT 1 FROM unnest(COALESCE(languages, '{}')) AS lang
           WHERE LOWER(TRIM(lang)) = ANY($1::text[])
         )`,
        [labels],
      ),
    ]);
    return {
      profileCount: profRes.rows[0]?.cnt || 0,
      jobCount: jobRes.rows[0]?.cnt || 0,
    };
  }

  return { profileCount: 0, jobCount: null };
}

async function rewriteReferences({
  category,
  matchLabels,
  replacementName,
  dbClient,
}) {
  if (!matchLabels || matchLabels.length === 0) {
    return { profiles: 0, jobs: category === "language" ? 0 : null };
  }

  if (category === "specialty") {
    const res = await dbClient.query(
      `UPDATE employee_profiles
       SET clinical_specialty = $1,
           updated_at = NOW()
       WHERE LOWER(TRIM(COALESCE(clinical_specialty, ''))) = ANY($2::text[])`,
      [replacementName, matchLabels],
    );
    return { profiles: res.rowCount || 0, jobs: null };
  }

  if (category === "license_type") {
    const res = await dbClient.query(
      `UPDATE employee_profiles
       SET professional_license = $1,
           updated_at = NOW()
       WHERE LOWER(TRIM(COALESCE(professional_license, ''))) = ANY($2::text[])`,
      [replacementName, matchLabels],
    );
    return { profiles: res.rowCount || 0, jobs: null };
  }

  if (category === "language") {
    const profRes = await dbClient.query(
      `WITH rewritten AS (
         SELECT ep.id,
                ARRAY(
                  SELECT (ARRAY_AGG(sub.val ORDER BY sub.ord))[1]
                  FROM (
                    SELECT CASE
                             WHEN LOWER(TRIM(el)) = ANY($2::text[]) THEN $1
                             ELSE TRIM(el)
                           END AS val,
                           ord
                    FROM unnest(COALESCE(ep.languages, '{}')) WITH ORDINALITY AS u(el, ord)
                    WHERE TRIM(el) <> ''
                  ) sub
                  GROUP BY LOWER(sub.val)
                  ORDER BY MIN(sub.ord) ASC
                ) AS next_langs
         FROM employee_profiles ep
         WHERE EXISTS (
           SELECT 1 FROM unnest(COALESCE(ep.languages, '{}')) AS el
           WHERE LOWER(TRIM(el)) = ANY($2::text[])
         )
       )
       UPDATE employee_profiles target
       SET languages = r.next_langs,
           updated_at = NOW()
       FROM rewritten r
       WHERE target.id = r.id`,
      [replacementName, matchLabels],
    );

    const jobRes = await dbClient.query(
      `WITH rewritten AS (
         SELECT j.id,
                ARRAY(
                  SELECT (ARRAY_AGG(sub.val ORDER BY sub.ord))[1]
                  FROM (
                    SELECT CASE
                             WHEN LOWER(TRIM(el)) = ANY($2::text[]) THEN $1
                             ELSE TRIM(el)
                           END AS val,
                           ord
                    FROM unnest(COALESCE(j.languages, '{}')) WITH ORDINALITY AS u(el, ord)
                    WHERE TRIM(el) <> ''
                  ) sub
                  GROUP BY LOWER(sub.val)
                  ORDER BY MIN(sub.ord) ASC
                ) AS next_langs
         FROM jobs j
         WHERE EXISTS (
           SELECT 1 FROM unnest(COALESCE(j.languages, '{}')) AS el
           WHERE LOWER(TRIM(el)) = ANY($2::text[])
         )
       )
       UPDATE jobs target
       SET languages = r.next_langs,
           updated_at = NOW()
       FROM rewritten r
       WHERE target.id = r.id`,
      [replacementName, matchLabels],
    );

    return {
      profiles: profRes.rowCount || 0,
      jobs: jobRes.rowCount || 0,
    };
  }

  return { profiles: 0, jobs: null };
}

const listActivePublicTerms = async ({ category } = {}) => {
  const params = [];
  let categorySql = "";
  if (category) {
    params.push(category);
    categorySql = `AND category = $1`;
  }

  const res = await query(
    `SELECT id, slug, name, category, synonyms
     FROM taxonomy_terms
     WHERE status = 'active' ${categorySql}
     ORDER BY category ASC, name ASC`,
    params,
  );
  return res.rows;
};

const listAdminTerms = async ({ category = "", status = "all", q = "" } = {}) => {
  const whereClauses = [];
  const params = [];

  if (category && category !== "all") {
    params.push(category);
    whereClauses.push(`t.category = $${params.length}`);
  }
  if (status && status !== "all") {
    params.push(status);
    whereClauses.push(`t.status = $${params.length}`);
  }
  if (q && String(q).trim()) {
    params.push(`%${String(q).trim()}%`);
    const idx = params.length;
    whereClauses.push(
      `(t.name ILIKE $${idx} OR t.slug ILIKE $${idx} OR EXISTS (SELECT 1 FROM unnest(t.synonyms) s WHERE s ILIKE $${idx}))`,
    );
  }

  const whereSql =
    whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

  const res = await query(
    `SELECT t.*,
            m.name AS merged_into_name
     FROM taxonomy_terms t
     LEFT JOIN taxonomy_terms m ON m.id = t.merged_into_id
     ${whereSql}
     ORDER BY t.category ASC,
              CASE t.status WHEN 'active' THEN 0 WHEN 'deprecated' THEN 1 ELSE 2 END,
              t.name ASC`,
    params,
  );

  const enriched = await Promise.all(
    res.rows.map(async (row) => {
      const usage = await computeUsageCountsForTerm(row);
      return {
        ...row,
        usage,
      };
    }),
  );

  return enriched;
};

const findTermById = async (termId, dbClient = null) => {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  try {
    const res = await exec(
      `SELECT t.*, m.name AS merged_into_name
       FROM taxonomy_terms t
       LEFT JOIN taxonomy_terms m ON m.id = t.merged_into_id
       WHERE t.id = $1`,
      [termId],
    );
    return res.rows[0] || null;
  } catch (err) {
    if (err.code === "22P02") return null;
    throw err;
  }
};

const lockCategoryTerms = async (category, dbClient) => {
  const res = await dbClient.query(
    `SELECT *
     FROM taxonomy_terms
     WHERE category = $1
     ORDER BY id ASC
     FOR UPDATE`,
    [category],
  );
  return res.rows;
};

const insertVersionEntry = async (
  {
    termId,
    version,
    action,
    beforeValue,
    afterValue,
    reason,
    adminUser,
  },
  dbClient,
) => {
  const res = await dbClient.query(
    `INSERT INTO taxonomy_versions (
       term_id, version, action, before_value, after_value, reason, changed_by_admin_id, changed_by_email
     )
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8)
     RETURNING *`,
    [
      termId,
      version,
      action,
      beforeValue ? JSON.stringify(beforeValue) : null,
      JSON.stringify(afterValue),
      reason,
      adminUser?.id || null,
      adminUser?.email || null,
    ],
  );
  return res.rows[0];
};

const listTermVersions = async (termId) => {
  try {
    const res = await query(
      `SELECT id, term_id, version, action, before_value, after_value, reason,
              changed_by_admin_id, changed_by_email, created_at
       FROM taxonomy_versions
       WHERE term_id = $1
       ORDER BY version DESC, created_at DESC`,
      [termId],
    );
    return res.rows;
  } catch (err) {
    if (err.code === "22P02") return [];
    throw err;
  }
};

const createTerm = async ({ category, name, synonyms, reason, adminUser }, dbClient) => {
  const trimmedName = String(name || "").trim();
  const cleanSynonyms = normalizeSynonyms(synonyms, trimmedName);
  const categoryTerms = await lockCategoryTerms(category, dbClient);

  assertCategoryUniqueness({
    categoryTerms,
    candidateName: trimmedName,
    candidateSynonyms: cleanSynonyms,
  });

  let slug = slugifyTerm(trimmedName);
  const existingSlugs = new Set(categoryTerms.map((t) => t.slug));
  let counter = 2;
  while (existingSlugs.has(slug)) {
    slug = `${slugifyTerm(trimmedName)}-${counter}`;
    counter += 1;
  }

  const res = await dbClient.query(
    `INSERT INTO taxonomy_terms (
       category, slug, name, synonyms, status, version, created_by_admin_id, updated_by_admin_id
     )
     VALUES ($1, $2, $3, $4::text[], 'active', 1, $5, $5)
     RETURNING *`,
    [category, slug, trimmedName, cleanSynonyms, adminUser.id],
  );
  const created = res.rows[0];

  await insertVersionEntry(
    {
      termId: created.id,
      version: 1,
      action: "created",
      beforeValue: null,
      afterValue: formatTermSnapshot(created),
      reason,
      adminUser,
    },
    dbClient,
  );

  return created;
};

const updateTerm = async ({ termId, name, synonyms, reason, adminUser }, dbClient) => {
  const existing = await findTermById(termId, dbClient);
  if (!existing) return { notFound: true };

  const categoryTerms = await lockCategoryTerms(existing.category, dbClient);
  const locked = categoryTerms.find((t) => String(t.id) === String(existing.id));
  if (!locked) return { notFound: true };

  if (locked.status === "merged") {
    throw new ApiError("Merged taxonomy terms are locked and cannot be edited", 409);
  }

  const nextName =
    name !== undefined ? String(name).trim() : locked.name;
  const nextSynonyms =
    synonyms !== undefined
      ? normalizeSynonyms(synonyms, nextName)
      : normalizeSynonyms(locked.synonyms, nextName);

  assertCategoryUniqueness({
    categoryTerms,
    excludeTermId: locked.id,
    candidateName: nextName,
    candidateSynonyms: nextSynonyms,
  });

  const renamed =
    nextName.toLowerCase() !== String(locked.name || "").trim().toLowerCase() ||
    nextName !== locked.name;

  let rewrites = {
    profiles: 0,
    jobs: locked.category === "language" ? 0 : null,
  };
  if (renamed) {
    rewrites = await rewriteReferences({
      category: locked.category,
      matchLabels: [String(locked.name || "").trim().toLowerCase()],
      replacementName: nextName,
      dbClient,
    });
  }

  const nextVersion = locked.version + 1;
  const res = await dbClient.query(
    `UPDATE taxonomy_terms
     SET name = $1,
         synonyms = $2::text[],
         version = $3,
         updated_by_admin_id = $4,
         updated_at = NOW()
     WHERE id = $5
     RETURNING *`,
    [nextName, nextSynonyms, nextVersion, adminUser.id, locked.id],
  );
  const updated = res.rows[0];

  const afterSnapshot = {
    ...formatTermSnapshot(updated),
    rewrites,
  };

  await insertVersionEntry(
    {
      termId: locked.id,
      version: nextVersion,
      action: "updated",
      beforeValue: formatTermSnapshot(locked),
      afterValue: afterSnapshot,
      reason,
      adminUser,
    },
    dbClient,
  );

  return {
    previous: locked,
    updated,
    rewrites,
  };
};

const changeTermStatus = async (
  { termId, targetStatus, reason, adminUser },
  dbClient,
) => {
  const existing = await findTermById(termId, dbClient);
  if (!existing) return { notFound: true };

  const categoryTerms = await lockCategoryTerms(existing.category, dbClient);
  const locked = categoryTerms.find((t) => String(t.id) === String(existing.id));
  if (!locked) return { notFound: true };

  if (locked.status === "merged") {
    throw new ApiError("Merged taxonomy terms cannot change status", 409);
  }
  if (locked.status === targetStatus) {
    throw new ApiError(`Taxonomy term is already ${targetStatus}`, 409);
  }

  const nextVersion = locked.version + 1;
  const res = await dbClient.query(
    `UPDATE taxonomy_terms
     SET status = $1,
         version = $2,
         updated_by_admin_id = $3,
         updated_at = NOW()
     WHERE id = $4
     RETURNING *`,
    [targetStatus, nextVersion, adminUser.id, locked.id],
  );
  const updated = res.rows[0];

  await insertVersionEntry(
    {
      termId: locked.id,
      version: nextVersion,
      action: targetStatus === "deprecated" ? "deprecated" : "reactivated",
      beforeValue: formatTermSnapshot(locked),
      afterValue: formatTermSnapshot(updated),
      reason,
      adminUser,
    },
    dbClient,
  );

  return {
    previous: locked,
    updated,
  };
};

const mergeTerms = async (
  { sourceTermId, targetTermId, reason, adminUser },
  dbClient,
) => {
  if (String(sourceTermId) === String(targetTermId)) {
    throw new ApiError("Cannot merge a taxonomy term into itself", 409);
  }

  const sourceInitial = await findTermById(sourceTermId, dbClient);
  if (!sourceInitial) return { notFound: "Source taxonomy term not found" };

  const targetInitial = await findTermById(targetTermId, dbClient);
  if (!targetInitial) return { notFound: "Target taxonomy term not found" };

  if (sourceInitial.category !== targetInitial.category) {
    throw new ApiError("Merge source and target must belong to the same category", 409);
  }

  const categoryTerms = await lockCategoryTerms(sourceInitial.category, dbClient);
  const source = categoryTerms.find((t) => String(t.id) === String(sourceTermId));
  const target = categoryTerms.find((t) => String(t.id) === String(targetTermId));

  if (!source || !target) {
    return { notFound: "Taxonomy term not found" };
  }

  if (source.status === "merged") {
    throw new ApiError("Source taxonomy term has already been merged", 409);
  }
  if (target.status !== "active") {
    throw new ApiError(
      `Merge target must be active (current status: '${target.status}')`,
      409,
    );
  }

  const matchLabels = collectTermMatchLabels(source);
  const rewrites = await rewriteReferences({
    category: source.category,
    matchLabels,
    replacementName: target.name,
    dbClient,
  });

  const combinedSynonyms = normalizeSynonyms(
    [...(target.synonyms || []), source.name, ...(source.synonyms || [])],
    target.name,
  );

  const nextSourceVersion = source.version + 1;
  const nextTargetVersion = target.version + 1;

  const [sourceUpdRes, targetUpdRes] = await Promise.all([
    dbClient.query(
      `UPDATE taxonomy_terms
       SET status = 'merged',
           merged_into_id = $1,
           version = $2,
           updated_by_admin_id = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [target.id, nextSourceVersion, adminUser.id, source.id],
    ),
    dbClient.query(
      `UPDATE taxonomy_terms
       SET synonyms = $1::text[],
           version = $2,
           updated_by_admin_id = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [combinedSynonyms, nextTargetVersion, adminUser.id, target.id],
    ),
  ]);

  const updatedSource = sourceUpdRes.rows[0];
  const updatedTarget = targetUpdRes.rows[0];

  const mergeMeta = {
    sourceId: source.id,
    sourceName: source.name,
    targetId: target.id,
    targetName: target.name,
    rewrites,
  };

  await insertVersionEntry(
    {
      termId: source.id,
      version: nextSourceVersion,
      action: "merged",
      beforeValue: formatTermSnapshot(source),
      afterValue: { ...formatTermSnapshot(updatedSource), ...mergeMeta },
      reason,
      adminUser,
    },
    dbClient,
  );

  await insertVersionEntry(
    {
      termId: target.id,
      version: nextTargetVersion,
      action: "updated",
      beforeValue: formatTermSnapshot(target),
      afterValue: { ...formatTermSnapshot(updatedTarget), ...mergeMeta },
      reason: `Merged '${source.name}' into '${target.name}': ${reason}`,
      adminUser,
    },
    dbClient,
  );

  return {
    sourcePrevious: source,
    sourceUpdated: updatedSource,
    targetPrevious: target,
    targetUpdated: updatedTarget,
    rewrites,
  };
};

module.exports = {
  TAXONOMY_CATEGORIES,
  TAXONOMY_STATUSES,
  slugifyTerm,
  normalizeSynonyms,
  collectTermMatchLabels,
  formatTermSnapshot,
  computeUsageCountsForTerm,
  listActivePublicTerms,
  listAdminTerms,
  findTermById,
  listTermVersions,
  createTerm,
  updateTerm,
  changeTermStatus,
  mergeTerms,
};
