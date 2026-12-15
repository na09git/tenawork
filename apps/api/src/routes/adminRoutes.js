const express = require("express");
const {
  listVerifications,
  reviewVerification,
} = require("../controllers/adminController");
const { requireAuth, authorize } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(requireAuth, authorize("ADMIN"));

router.get("/verifications", listVerifications);
router.patch("/verifications/:role/:profileId", reviewVerification);

module.exports = router;
