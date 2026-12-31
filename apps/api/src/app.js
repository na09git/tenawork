const express = require("express");
const path = require("path");
const cors = require("cors");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const xss = require("xss");
const hpp = require("hpp");

const authRoutes = require("./routes/auth");
const employeeRoutes = require("./routes/employees");
const employerRoutes = require("./routes/employers");
const jobRoutes = require("./routes/jobs");
const matchRoutes = require("./routes/match");
const applicationRoutes = require("./routes/applications");
const conversationRoutes = require("./routes/conversations");
const savedJobRoutes = require("./routes/savedJobs");
const verificationRoutes = require("./routes/verificationRoutes");
const adminRoutes = require("./routes/adminRoutes");
const notificationRoutes = require("./routes/notifications");
const taxonomyRoutes = require("./routes/taxonomy");
const searchRoutes = require("./routes/search");
const announcementRoute = require("./routes/announcementRoutes");
const testimonialRoute = require("./routes/testimonialRoutes");
const ApiError = require("./utils/apiError");
const errorHandler = require("./middleware/error.middleware");
const { generalLimiter } = require("./middleware/rateLimit.middleware");
const { getAllowedOrigins, normalizeOrigin } = require("./utils/corsConfig");
const statRoute = require("./routes/statRoutes");

const app = express();

if (
  ["1", "true", "yes"].includes(
    String(process.env.TRUST_PROXY || "")
      .trim()
      .toLowerCase(),
  )
) {
  app.set("trust proxy", 1);
}

// 1. Security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

// 2. CORS (Allow cookies/credentials from explicit origin allowlist only; no wildcard)
app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin or server-to-server requests without an Origin header;
      // cookie-authenticated endpoints enforce Origin/Referer separately via requireCsrfAndOrigin.
      if (!origin) return callback(null, true);
      const allowedOrigins = getAllowedOrigins();
      const normalized = normalizeOrigin(origin);
      if (normalized && allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(
        new ApiError("Forbidden: Origin not allowed by CORS", 403),
      );
    },
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  }),
);

// 3. Body & Cookie Parsers
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

// 4. XSS Sanitization Middleware (xss is a function, so wrap it in middleware)
const sanitizeObject = (obj) => {
  if (!obj || typeof obj !== "object") return obj;
  for (const key in obj) {
    if (key.toLowerCase().includes("password")) continue; // Don't alter passwords
    if (typeof obj[key] === "string") {
      obj[key] = xss(obj[key]);
    } else if (typeof obj[key] === "object") {
      sanitizeObject(obj[key]);
    }
  }
  return obj;
};

app.use((req, res, next) => {
  if (req.body) sanitizeObject(req.body);
  next();
});

// 5. HTTP Parameter Pollution (Safe for both Express 4 and Express 5)
const hppMiddleware = hpp({
  whitelist: ["location", "experience", "salary", "jobType"], // Add job filter fields you allow multiple values for
});

app.use((req, res, next) => {
  Object.defineProperty(req, "query", {
    value: { ...req.query },
    writable: true,
    configurable: true,
  });
  hppMiddleware(req, res, next);
});

// 6. Logging & Rate Limiting
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

const version = process.env.VERSION || "v1";

// Health Check
app.get(`/api/${version}/health`, (req, res) => {
  res.json({ success: true, service: "tenawork-api" });
});

app.use(`/api/${version}`, generalLimiter);

// Do NOT serve /uploads/verifications statically without signature; verification documents
// are served exclusively via short-lived HMAC signed URLs in /api/v1/verifications/documents/...
app.use(`/api/${version}/notifications`, notificationRoutes);

// 7. Routes
app.use(`/api/${version}/auth`, authRoutes);
app.use(`/api/${version}/employees`, employeeRoutes);
app.use(`/api/${version}/employers`, employerRoutes);
app.use(`/api/${version}/jobs`, jobRoutes);
app.use(`/api/${version}/matches`, matchRoutes);
app.use(`/api/${version}/applications`, applicationRoutes);
app.use(`/api/${version}/conversations`, conversationRoutes);
app.use(`/api/${version}/saved-jobs`, savedJobRoutes);
app.use(`/api/${version}/verifications`, verificationRoutes);
app.use(`/api/${version}/admin`, adminRoutes);
app.use(`/api/${version}/taxonomy`, taxonomyRoutes);
app.use(`/api/${version}/search`, searchRoutes);
app.use(`/api/${version}/stats`, statRoute);
app.use(`/api/${version}/announcement`, announcementRoute);
app.use(`/api/${version}/testimonials`, testimonialRoute);

// 8. 404 Catch-All (Works in both Express 4 & Express 5 without wildcard syntax errors)
app.use((req, res, next) => {
  next(new ApiError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// 9. Global Error Handling
app.use(errorHandler);

module.exports = app;
