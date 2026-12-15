const { query } = require("../config/db");

/**
 * Builds a case-insensitive alias -> canonical active term name map
 * from taxonomy_terms rows (active names, active synonyms, and merged terms).
 * Deprecated terms are excluded so already-stored deprecated values stay untouched.
 */
function buildTaxonomyAliasMap(rows = [], category) {
  const byId = new Map();
  const categoryRows = [];

  for (const row of rows) {
    if (category && row.category !== category) continue;
    byId.set(String(row.id), row);
    categoryRows.push(row);
  }

  const aliasMap = new Map();

  for (const row of categoryRows) {
    if (row.status !== "active") continue;
    const canonical = String(row.name || "").trim();
    if (!canonical) continue;
    aliasMap.set(canonical.toLowerCase(), canonical);
    if (Array.isArray(row.synonyms)) {
      for (const syn of row.synonyms) {
        const cleaned = String(syn || "").trim().toLowerCase();
        if (cleaned && !aliasMap.has(cleaned)) {
          aliasMap.set(cleaned, canonical);
        }
      }
    }
  }

  // Resolve merged terms (including multi-hop chains) to an active target
  for (const row of categoryRows) {
    if (row.status !== "merged" || !row.merged_into_id) continue;
    const visited = new Set([String(row.id)]);
    let cursor = byId.get(String(row.merged_into_id));
    while (cursor && cursor.status === "merged" && cursor.merged_into_id) {
      if (visited.has(String(cursor.id))) {
        cursor = null;
        break;
      }
      visited.add(String(cursor.id));
      cursor = byId.get(String(cursor.merged_into_id));
    }
    if (!cursor || cursor.status !== "active") continue;

    const targetName = String(cursor.name || "").trim();
    const rowName = String(row.name || "").trim().toLowerCase();
    if (rowName && !aliasMap.has(rowName)) {
      aliasMap.set(rowName, targetName);
    }
    if (Array.isArray(row.synonyms)) {
      for (const syn of row.synonyms) {
        const cleaned = String(syn || "").trim().toLowerCase();
        if (cleaned && !aliasMap.has(cleaned)) {
          aliasMap.set(cleaned, targetName);
        }
      }
    }
  }

  return aliasMap;
}

function normalizeScalarWithAliasMap(rawValue, aliasMap) {
  if (rawValue === null || rawValue === undefined) return rawValue;
  const trimmed = String(rawValue).trim();
  if (!trimmed) return null;
  return aliasMap.get(trimmed.toLowerCase()) || trimmed;
}

function normalizeListWithAliasMap(rawList, aliasMap) {
  if (!Array.isArray(rawList)) return rawList;
  const seen = new Set();
  const out = [];

  for (const rawItem of rawList) {
    if (rawItem === null || rawItem === undefined) continue;
    const trimmed = String(rawItem).trim();
    if (!trimmed) continue;
    const resolved = aliasMap.get(trimmed.toLowerCase()) || trimmed;
    const key = resolved.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(resolved);
  }
  return out;
}

async function loadTaxonomyRowsForCategories(categories = [], dbClient = null) {
  if (!Array.isArray(categories) || categories.length === 0) return [];
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  try {
    const res = await exec(
      `SELECT id, category, name, synonyms, status, merged_into_id
       FROM taxonomy_terms
       WHERE category = ANY($1::text[])
         AND status IN ('active', 'merged')`,
      [categories],
    );
    return Array.isArray(res?.rows) ? res.rows : [];
  } catch (err) {
    // Graceful fallback if taxonomy_terms table is absent in isolated unit tests
    if (err?.code === "42P01") return [];
    throw err;
  }
}

/**
 * Shared normalization helper used by employee_profiles and jobs save paths.
 */
async function normalizeTaxonomyValues(
  { specialty, licenseType, languages },
  dbClient = null,
) {
  const categoriesNeeded = [];
  if (specialty !== undefined && specialty !== null) {
    categoriesNeeded.push("specialty");
  }
  if (licenseType !== undefined && licenseType !== null) {
    categoriesNeeded.push("license_type");
  }
  if (Array.isArray(languages)) {
    categoriesNeeded.push("language");
  }

  const rows = await loadTaxonomyRowsForCategories(categoriesNeeded, dbClient);

  const result = {};
  if (specialty !== undefined) {
    const map = buildTaxonomyAliasMap(rows, "specialty");
    result.specialty = normalizeScalarWithAliasMap(specialty, map);
  }
  if (licenseType !== undefined) {
    const map = buildTaxonomyAliasMap(rows, "license_type");
    result.licenseType = normalizeScalarWithAliasMap(licenseType, map);
  }
  if (languages !== undefined) {
    const map = buildTaxonomyAliasMap(rows, "language");
    result.languages = normalizeListWithAliasMap(languages, map);
  }
  return result;
}

module.exports = {
  buildTaxonomyAliasMap,
  normalizeScalarWithAliasMap,
  normalizeListWithAliasMap,
  normalizeTaxonomyValues,
};
