const express = require("express");
const {
  createApplication,
  getApplications,
} = require("../controllers/applicationController");
const requireAuth = require("../middleware/auth.middleware").requireAuth;
const router = express.Router();

router.use(requireAuth);

router.post("/", createApplication);
router.get("/", getApplications);

module.exports = router;
