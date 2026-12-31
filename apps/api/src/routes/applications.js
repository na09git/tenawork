const express = require("express");
const { body } = require("express-validator");
const {
  createApplication,
  getApplications,
  updateApplicationStatus,
} = require("../controllers/applicationController");
const { requireAuth, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate");

const router = express.Router();

router.use(requireAuth);

router.post(
  "/",
  validate([
    body("jobId").notEmpty().withMessage("Job ID is required"),
    body("coverLetter")
      .optional({ values: "null" })
      .isString()
      .withMessage("Cover letter must be text")
      .isLength({ max: 2000 })
      .withMessage("Cover letter must be 2000 characters or fewer"),
  ]),
  createApplication,
);
router.get("/", getApplications);
router.patch(
  "/:id/status",
  authorize("EMPLOYER"),
  validate([
    body("status")
      .isIn(["REVIEWING", "SHORTLISTED", "ACCEPTED", "HIRED", "REJECTED"])
      .withMessage(
        "status must be one of: REVIEWING, SHORTLISTED, ACCEPTED, HIRED, REJECTED",
      ),
  ]),
  updateApplicationStatus,
);

module.exports = router;
