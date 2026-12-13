const express = require("express");
const { body, param } = require("express-validator");
const {
  getSavedJobs,
  saveJob,
  removeSavedJob,
} = require("../controllers/savedJobController");
const { requireAuth, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate");

const router = express.Router();

router.use(requireAuth, authorize("EMPLOYEE"));

router.get("/", getSavedJobs);
router.post(
  "/",
  validate([body("jobId").isUUID().withMessage("Valid jobId is required")]),
  saveJob,
);
router.delete(
  "/:jobId",
  validate([param("jobId").isUUID().withMessage("Valid jobId is required")]),
  removeSavedJob,
);

module.exports = router;
