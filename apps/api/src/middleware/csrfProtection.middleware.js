const ApiError = require("../utils/apiError");
const { getAllowedOrigins, normalizeOrigin } = require("../utils/corsConfig");

const CSRF_HEADER_NAME = "x-requested-with";
const CSRF_HEADER_VALUE = "tenawork-web";

/**
 * Protects cookie-authenticated endpoints (/auth/refresh, /auth/logout):
 * 1. Requires custom header `X-Requested-With: tenawork-web` (forces CORS preflight).
 * 2. Requires a valid `Origin` matching the explicit allowlist (with Referer
 *    fallback ONLY when Origin is absent in non-production dev/test).
 */
function requireCsrfAndOrigin(req, res, next) {
  const customHeader = String(req.get(CSRF_HEADER_NAME) || "").trim();
  if (customHeader !== CSRF_HEADER_VALUE) {
    return next(new ApiError("Forbidden: Missing or invalid CSRF header", 403));
  }

  const allowedOrigins = getAllowedOrigins();
  const rawOrigin = req.get("Origin");
  const isProd = process.env.NODE_ENV === "production";

  if (rawOrigin) {
    const normalized = normalizeOrigin(rawOrigin);
    if (!normalized || !allowedOrigins.includes(normalized)) {
      return next(new ApiError("Forbidden: Origin not allowed", 403));
    }
    return next();
  }

  // Missing Origin header is unconditionally rejected in production
  if (isProd) {
    return next(new ApiError("Forbidden: Origin header is required", 403));
  }

  // Dev/test fallback to Referer only when Origin is absent
  const rawReferer = req.get("Referer");
  if (!rawReferer) {
    return next(new ApiError("Forbidden: Origin header is required", 403));
  }

  const refererOrigin = normalizeOrigin(rawReferer);
  if (!refererOrigin || !allowedOrigins.includes(refererOrigin)) {
    return next(new ApiError("Forbidden: Origin not allowed", 403));
  }

  return next();
}

module.exports = {
  CSRF_HEADER_NAME,
  CSRF_HEADER_VALUE,
  requireCsrfAndOrigin,
};
