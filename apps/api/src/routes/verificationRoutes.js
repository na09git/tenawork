const express = require("express");
const {
  getMyVerificationStatus,
  submitVerification,
  serveSignedVerificationDocument,
} = require("../controllers/verificationController");
const { requireAuth } = require("../middleware/auth.middleware");
const {
  uploadVerificationDocuments,
} = require("../middleware/uploadVerification");

const router = express.Router();

// Short-lived HMAC signed URL endpoint (do not require Bearer header inside browser iframe/img previews)
router.get("/documents/:role/:profileId/:docType", serveSignedVerificationDocument);

router.use(requireAuth);

router.get("/me", getMyVerificationStatus);
router.post("/submit", uploadVerificationDocuments, submitVerification);

module.exports = router;
