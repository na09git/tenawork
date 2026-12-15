import api, { responseData } from "./apiClient.js";

export async function globalSearch(query, { limit = 5 } = {}) {
  const trimmed = String(query || "").trim();
  if (trimmed.length < 2) {
    return { query: trimmed, groups: [] };
  }

  return responseData(
    await api.get("/search", {
      params: { q: trimmed, limit },
    }),
  );
}

const searchService = { globalSearch };
export default searchService;
