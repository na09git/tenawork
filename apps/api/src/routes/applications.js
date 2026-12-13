const express = require("express");
const { body } = require("express-validator");
const {
  createApplication,
  getApplications,
} = require("../controllers/applicationController");
const requireAuth = require("../middleware/auth.middleware").requireAuth;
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

module.exports = router;
