const rateLimit = require("express-rate-limit");

// 1. General limiter for all API routes (e.g., 100 requests per 15 mins)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 100, // Max requests per IP per window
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

module.exports = { generalLimiter, authLimiter };
