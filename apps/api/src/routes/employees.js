// ACTION: CREATE
// FILE: src/routes/employees.js
const express = require("express");
const { body } = require("express-validator");
const {
  getProfile,
  updateProfile,
} = require("../controllers/employeeController");
const { normalizeProfilePayload } = require("../repositories/employeeProfile.repository");
const {
  HEALTH_PRIORITIES,
  matchesCaseInsensitive,
} = require("../constants/healthPriorities");
const { requireAuth, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate");

const router = express.Router();

const normalizeProfileBody = (req, _res, next) => {
  req.body = normalizeProfilePayload(req.body);
  next();
};

const isProvided = (value) =>
  value !== undefined && value !== null && value !== "";

const isCompleteSubmission = (_value, { req }) => req.body?.isComplete === true;

const requireIfComplete = (field, message) =>
  body(field)
    .if(isCompleteSubmission)
    .custom((value) => isProvided(value))
    .withMessage(message);

const validateProfileRules = [
  body("isComplete")
    .optional()
    .isBoolean()
    .withMessage("isComplete must be a boolean"),
  requireIfComplete("profession", "Profession is required"),
  requireIfComplete("highestQualification", "Highest qualification is required"),
  requireIfComplete("clinicalSpecialty", "Clinical specialty is required"),
  requireIfComplete("yearsExperience", "Years of experience is required"),
  requireIfComplete("professionalLicense", "Professional license is required"),
  requireIfComplete("workType", "Employment type is required"),
  requireIfComplete("preferredShifts", "Preferred shifts are required"),
  requireIfComplete("institutionType", "Institution type is required"),
  requireIfComplete("workMode", "Work mode is required"),
  requireIfComplete("salaryMin", "Minimum monthly salary is required"),
  requireIfComplete("location", "Preferred location is required"),

  body("languages")
    .if(isCompleteSubmission)
    .isArray({ min: 1 })
    .withMessage("Select at least one language"),
  body("healthPriorities")
    .if(isCompleteSubmission)
    .isArray({ min: 1 })
    .withMessage("Select at least one care priority"),

  body("yearsExperience")
    .if((value) => isProvided(value))
    .isFloat({ min: 0, max: 70 })
    .withMessage("Years of experience must be 0 or greater"),
  body("salaryMin")
    .if((value) => isProvided(value))
    .isFloat({ gt: 0 })
    .withMessage("Minimum monthly salary must be greater than zero"),
  body("salaryMax")
    .if((value) => isProvided(value))
    .isFloat({ gt: 0 })
    .withMessage("Maximum monthly salary must be greater than zero")
    .custom((value, { req }) => {
      if (isProvided(req.body.salaryMin) && Number(value) < Number(req.body.salaryMin)) {
        throw new Error("Maximum salary cannot be below minimum salary");
      }
      return true;
    }),
  body("willingToRelocate")
    .optional({ values: "null" })
    .isBoolean()
    .withMessage("Willing to relocate must be a boolean"),
  body("certifications")
    .optional({ values: "null" })
    .isArray()
    .withMessage("Certifications must be a list"),
  body("languages")
    .optional({ values: "null" })
    .isArray()
    .withMessage("Languages must be a list"),
  body("healthPriorities")
    .optional({ values: "null" })
    .isArray()
    .withMessage("Care priorities must be a list")
    .custom((arr) =>
      arr.every((item) => matchesCaseInsensitive(HEALTH_PRIORITIES, item)),
    )
    .withMessage(
      `Care priorities values must be from: ${HEALTH_PRIORITIES.join(", ")}`,
    ),
  body("freeText")
    .optional({ values: "null" })
    .isString()
    .isLength({ max: 500 })
    .withMessage("Professional bio must be 500 characters or fewer"),
];

router.use(requireAuth, authorize("EMPLOYEE"));

router.get("/profile", getProfile);
router.put(
  "/profile",
  normalizeProfileBody,
  validate(validateProfileRules),
  updateProfile,
);

module.exports = router;
