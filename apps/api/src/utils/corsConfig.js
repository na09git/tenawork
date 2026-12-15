const DEFAULT_DEV_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

function normalizeOrigin(value) {
  if (!value || typeof value !== "string") return null;
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

function getAllowedOrigins() {
  const configured = process.env.CORS_ORIGINS || process.env.CLIENT_URL || "";
  const list = configured
    .split(",")
    .map((item) => normalizeOrigin(item))
    .filter(Boolean);

  if (list.length > 0) {
    return Array.from(new Set(list));
  }

  return process.env.NODE_ENV === "production" ? [] : DEFAULT_DEV_ORIGINS;
}

module.exports = {
  normalizeOrigin,
  getAllowedOrigins,
};
