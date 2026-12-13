const express = require("express");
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
router.post("/", createJob);
router.put("/:id", updateJob);
router.delete("/:id", deleteJob);

module.exports = router;
