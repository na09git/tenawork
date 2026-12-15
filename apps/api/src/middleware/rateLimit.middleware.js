const rateLimit = require("express-rate-limit");

// 1. General limiter for all API routes
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: process.env.NODE_ENV === "production" ? 600 : 1000, // Accommodates SPA navigation and polling
  standardHeaders: "draft-7", // Sends RateLimit-* headers to the client
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many requests from this IP, please try again after 15 minutes.",
  },
});

// 2. Strict limiter for login/register routes (e.g., 10 attempts per 15 mins)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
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

module.exports = { generalLimiter, authLimiter, forgotPasswordLimiter };
