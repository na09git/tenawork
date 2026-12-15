const rateLimit = require("express-rate-limit");

// 1. General limiter for all API routes
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: process.env.NODE_ENV === "production" ? 600 : 1000, // Accommodates SPA navigation and polling
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many requests from this IP, please try again after 15 minutes.",
  },
});

// 2. Strict limiter for login/register routes (10 attempts per 15 mins)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many login attempts, please try again after 15 minutes.",
  },
});

// 3. Strict limiter for password reset requests
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many password reset requests, please try again after 15 minutes.",
  },
});

// 4. Rate limiter for session refresh calls (allows normal multi-tab reloads, blocks abuse)
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many session refresh requests, please try again shortly.",
  },
});

// 5. Rate limiter for sensitive admin mutations (role edits, verification actions)
const adminSensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many admin action requests, please slow down briefly.",
  },
});

module.exports = {
  generalLimiter,
  authLimiter,
  forgotPasswordLimiter,
  refreshLimiter,
  adminSensitiveLimiter,
};
