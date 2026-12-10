const express = require("express");

// Third-party middleware

const cors = require("cors");
const morgan = require("morgan");

const authRoutes = require("./routes/auth");
const employeeRoutes = require("./routes/employees");
const employerRoutes = require("./routes/employers");
const jobRoutes = require("./routes/jobs");
const matchRoutes = require("./routes/match");
const applicationRoutes = require("./routes/applications");
const conversationRoutes = require("./routes/conversations");
const ApiError = require("./utils/apiError");
const errorHandler = require("./middleware/error.middleware");

const app = express();
// Middleware
app.use(cors({ origin: "*" }));
app.use(express.json());
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// Health Check
app.get("/api/health", (req, res) => {
  res.json({ success: true, service: "tenawork-api" });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/employers", employerRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/match", matchRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/conversations", conversationRoutes);

app.all("*", (req, res, next) => {
  next(new ApiError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// Error Handling
app.use(errorHandler);

module.exports = app;
