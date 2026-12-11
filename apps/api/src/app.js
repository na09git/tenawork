const express = require("express");

// Third-party middleware

const cors = require("cors");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");

const authRoutes = require("./routes/auth");
const employeeRoutes = require("./routes/employees");
const employerRoutes = require("./routes/employers");
const jobRoutes = require("./routes/jobs");
const matchRoutes = require("./routes/match");
const applicationRoutes = require("./routes/applications");
const conversationRoutes = require("./routes/conversations");
const ApiError = require("./utils/apiError");
const errorHandler = require("./middleware/error.middleware");
const { generalLimiter } = require("./middleware/rateLimit.middleware");

const app = express();
// Middleware
app.use(cors({ origin: "*" }));
app.use(express.json());
app.use(cookieParser());

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}
const version = process.env.VERSION;

// Health Check
app.get(`/api/${version}/health`, (req, res) => {
  res.json({ success: true, service: "tenawork-api" });
});

app.use(generalLimiter);

// Routes
app.use(`/api/${version}/auth`, authRoutes);
app.use(`/api/${version}/employees`, employeeRoutes);
app.use(`/api/${version}/employers`, employerRoutes);
app.use(`/api/${version}/jobs`, jobRoutes);
app.use(`/api/${version}/match`, matchRoutes);
app.use(`/api/${version}/applications`, applicationRoutes);
app.use(`/api/${version}/conversations`, conversationRoutes);

app.all("*", (req, res, next) => {
  next(new ApiError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// Error Handling
app.use(errorHandler);

module.exports = app;
