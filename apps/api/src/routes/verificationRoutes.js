const express = require("express");
const {
  getMyVerificationStatus,
  submitVerification,
} = require("../controllers/verificationController");
const { requireAuth } = require("../middleware/auth.middleware");
const {
  uploadVerificationDocuments,
} = require("../middleware/uploadVerification");

const router = express.Router();

router.use(requireAuth);

router.get("/me", getMyVerificationStatus);
router.post("/submit", uploadVerificationDocuments, submitVerification);

module.exports = router;
