// ACTION: CREATE
// FILE: src/routes/employers.js
const express = require("express");
const {
  getProfile,
  updateProfile,
} = require("../controllers/employerController");
const { getMyJobs } = require("../controllers/jobController");
const { requireAuth, authorize } = require("../middleware/auth.middleware");
const router = express.Router();

router.use(requireAuth, authorize("EMPLOYER"));

router.get("/profile", getProfile);
router.put("/profile", updateProfile);
router.get("/me/jobs", getMyJobs);

module.exports = router;
