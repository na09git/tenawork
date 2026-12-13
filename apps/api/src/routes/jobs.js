const express = require("express");
const { body } = require("express-validator");
const {
  getJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
  getMyJobs,
  getAvailableCities,
} = require("../controllers/jobController");
const { getJobApplicants } = require("../controllers/applicationController");
const { requireAuth, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate");

const WORK_TYPES = ["Full-time", "Part-time", "Contract"];
const WORK_MODES = ["On-site", "Hybrid", "Remote"];
const INSTITUTION_TYPES = [
  "Hospital",
  "Public Hospital",
  "Clinic",
  "Health Center",
];
const HEALTH_PRIORITIES = [
  "Primary Care",
  "Critical Care",
  "Mental Health",
  "Maternal Health",
  "Infectious Diseases",
  "Surgery",
  "Pediatrics",
  "Specialty Care",
];

const matchesCaseInsensitive = (list, value) =>
  list.some((opt) => opt.toLowerCase() === String(value ?? "").trim().toLowerCase());

const createJobRules = [
  body("title").trim().notEmpty().withMessage("Job title is required"),
  body("location").trim().notEmpty().withMessage("Location is required"),
  body("institutionType")
    .trim()
    .notEmpty()
    .withMessage("Institution type is required")
    .custom((value) => matchesCaseInsensitive(INSTITUTION_TYPES, value))
    .withMessage(`institutionType must be one of: ${INSTITUTION_TYPES.join(", ")}`),
  body("workType")
    .isIn(WORK_TYPES)
    .withMessage(`workType must be one of: ${WORK_TYPES.join(", ")}`),
  body("workMode")
    .isIn(WORK_MODES)
    .withMessage(`workMode must be one of: ${WORK_MODES.join(", ")}`),
  body("healthPriorities")
    .optional({ values: "null" })
    .isArray()
    .withMessage("healthPriorities must be a list")
    .custom((arr) => arr.every((item) => matchesCaseInsensitive(HEALTH_PRIORITIES, item)))
    .withMessage(`healthPriorities values must be from: ${HEALTH_PRIORITIES.join(", ")}`),
  body("salaryMin")
    .isFloat({ min: 0 })
    .withMessage("Minimum salary must be 0 or greater"),
  body("salaryMax")
    .isFloat({ min: 0 })
    .withMessage("Maximum salary must be 0 or greater")
    .custom((value, { req }) => {
      if (Number(value) < Number(req.body.salaryMin)) {
        throw new Error("Maximum salary cannot be below minimum salary");
      }
      return true;
    }),
];

const updateJobRules = [
  body("institutionType")
    .optional()
    .trim()
    .custom((value) => matchesCaseInsensitive(INSTITUTION_TYPES, value))
    .withMessage(`institutionType must be one of: ${INSTITUTION_TYPES.join(", ")}`),
  body("healthPriorities")
    .optional({ values: "null" })
    .isArray()
    .withMessage("healthPriorities must be a list")
    .custom((arr) => arr.every((item) => matchesCaseInsensitive(HEALTH_PRIORITIES, item)))
    .withMessage(`healthPriorities values must be from: ${HEALTH_PRIORITIES.join(", ")}`),
  body("workType")
    .optional()
    .isIn(WORK_TYPES)
    .withMessage(`workType must be one of: ${WORK_TYPES.join(", ")}`),
  body("workMode")
    .optional()
    .isIn(WORK_MODES)
    .withMessage(`workMode must be one of: ${WORK_MODES.join(", ")}`),
  body("salaryMin")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Minimum salary must be 0 or greater"),
  body("salaryMax")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Maximum salary must be 0 or greater"),
];

const router = express.Router();

// Public routes
router.get("/", getJobs);
router.get("/cities", getAvailableCities);
// Protected routes (EMPLOYER only)
// Placed BEFORE /:id so "/my-jobs" isn't mistaken for an :id
router.get("/my-jobs", requireAuth, authorize("EMPLOYER"), getMyJobs);

// Public single job route
router.get("/:id", getJobById);

// Remaining protected employer routes
router.use(requireAuth, authorize("EMPLOYER"));
router.get("/:jobId/applications", getJobApplicants);
router.post("/", validate(createJobRules), createJob);
router.put("/:id", validate(updateJobRules), updateJob);
router.delete("/:id", deleteJob);

module.exports = router;
