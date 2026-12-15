import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CLINICAL_SPECIALTY_OPTIONS,
  LANGUAGE_OPTIONS,
  LICENSE_OPTIONS,
} from "@/features/professional/constants/preferenceOptions.js";
import api, { getErrorMessage, responseData } from "@/services/apiClient.js";

const STATIC_FALLBACKS = Object.freeze({
  specialty: CLINICAL_SPECIALTY_OPTIONS,
  license_type: LICENSE_OPTIONS,
  language: LANGUAGE_OPTIONS,
});

// Category-scoped in-memory cache and request deduplication
const categoryCache = new Map();
const inFlightRequests = new Map();

export function clearTaxonomyCache() {
  categoryCache.clear();
  inFlightRequests.clear();
}

export function buildStaticFallbackTerms(category) {
  const list = STATIC_FALLBACKS[category] || [];
  return list.map((name) => ({
    id: `static-${category}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name,
    category,
    synonyms: [],
  }));
}

function buildLookupMap(terms = []) {
  const lookup = new Map();
  for (const term of terms) {
    const canonicalName = String(term?.name || "").trim();
    if (!canonicalName) continue;
    lookup.set(canonicalName.toLowerCase(), canonicalName);
    if (Array.isArray(term.synonyms)) {
      for (const syn of term.synonyms) {
        const cleaned = String(syn || "").trim().toLowerCase();
        if (cleaned && !lookup.has(cleaned)) {
          lookup.set(cleaned, canonicalName);
        }
      }
    }
  }
  return lookup;
}

/**
 * Resolves a stored value against active taxonomy names & synonyms (including merged old names).
 * Returns the canonical active name when matched, or the trimmed original value if deprecated/unknown.
 */
export function canonicalizeTaxonomyValue(rawValue, terms = []) {
  const trimmed = String(rawValue ?? "").trim();
  if (!trimmed) return "";
  const lookup = buildLookupMap(terms);
  return lookup.get(trimmed.toLowerCase()) || trimmed;
}

/**
 * Canonicalizes a multi-select list (e.g. languages) and de-duplicates case-insensitively.
 */
export function canonicalizeTaxonomyList(rawList, terms = []) {
  if (!Array.isArray(rawList)) return [];
  const lookup = buildLookupMap(terms);
  const seen = new Set();
  const result = [];

  for (const rawItem of rawList) {
    const trimmed = String(rawItem ?? "").trim();
    if (!trimmed) continue;
    const resolved = lookup.get(trimmed.toLowerCase()) || trimmed;
    const key = resolved.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(resolved);
  }
  return result;
}

/**
 * Builds <select> options from active taxonomy names while keeping any existing
 * deprecated or unknown value visible and marked "(no longer offered)".
 */
export function buildSelectOptionsWithLegacy(activeNames = [], currentValue = "") {
  const options = activeNames.map((name) => ({
    value: name,
    label: name,
    isLegacy: false,
  }));

  const trimmed = String(currentValue ?? "").trim();
  if (!trimmed) return options;

  const isActive = activeNames.some(
    (name) => name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (!isActive) {
    options.unshift({
      value: trimmed,
      label: `${trimmed} (no longer offered)`,
      isLegacy: true,
    });
  }
  return options;
}

/**
 * Builds multi-select options from active taxonomy names plus any already-selected
 * deprecated or unknown values marked "(no longer offered)".
 */
export function buildMultiSelectOptionsWithLegacy(
  activeNames = [],
  selectedValues = [],
) {
  const options = activeNames.map((name) => ({
    value: name,
    label: name,
    isLegacy: false,
  }));

  const activeSet = new Set(activeNames.map((n) => n.toLowerCase()));
  const seenLegacy = new Set();

  if (Array.isArray(selectedValues)) {
    for (const raw of selectedValues) {
      const trimmed = String(raw ?? "").trim();
      const lower = trimmed.toLowerCase();
      if (!trimmed || activeSet.has(lower) || seenLegacy.has(lower)) continue;
      seenLegacy.add(lower);
      options.push({
        value: trimmed,
        label: `${trimmed} (no longer offered)`,
        isLegacy: true,
      });
    }
  }
  return options;
}

export async function fetchCategoryTerms(category, { force = false } = {}) {
  if (!category) return [];
  if (!force && categoryCache.has(category)) {
    return categoryCache.get(category);
  }
  if (!force && inFlightRequests.has(category)) {
    return inFlightRequests.get(category);
  }

  const request = (async () => {
    try {
      const data = await responseData(
        await api.get("/taxonomy", { params: { category } }),
      );
      const list = Array.isArray(data) ? data.filter((t) => t?.name) : [];
      if (list.length === 0) {
        const fallback = buildStaticFallbackTerms(category);
        categoryCache.set(category, { terms: fallback, isFallback: true });
        return categoryCache.get(category);
      }
      categoryCache.set(category, { terms: list, isFallback: false });
      return categoryCache.get(category);
    } finally {
      inFlightRequests.delete(category);
    }
  })();

  inFlightRequests.set(category, request);
  return request;
}

export function useTaxonomy(category) {
  const cached = categoryCache.get(category);
  const fallbackTerms = useMemo(
    () => buildStaticFallbackTerms(category),
    [category],
  );

  const [terms, setTerms] = useState(() =>
    cached ? cached.terms : fallbackTerms,
  );
  const [loading, setLoading] = useState(() => Boolean(category && !cached));
  const [error, setError] = useState(null);
  const [isFallback, setIsFallback] = useState(() =>
    cached ? cached.isFallback : true,
  );

  const load = useCallback(
    async ({ force = false } = {}) => {
      if (!category) return;
      if (!force && categoryCache.has(category)) {
        const entry = categoryCache.get(category);
        setTerms(entry.terms);
        setIsFallback(entry.isFallback);
        setLoading(false);
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const result = await fetchCategoryTerms(category, { force });
        setTerms(result.terms);
        setIsFallback(result.isFallback);
      } catch (err) {
        setTerms(fallbackTerms);
        setIsFallback(true);
        setError(getErrorMessage(err) || "Could not load live taxonomy options.");
      } finally {
        setLoading(false);
      }
    },
    [category, fallbackTerms],
  );

  useEffect(() => {
    load();
  }, [load]);

  const options = useMemo(
    () => terms.map((term) => term.name).filter(Boolean),
    [terms],
  );

  return {
    terms,
    options,
    loading,
    error,
    isFallback,
    refresh: () => load({ force: true }),
  };
}
