const express = require("express");
const {
  getJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
  getMyJobs,
} = require("../controllers/jobController");
const { getJobApplicants } = require("../controllers/applicationController");
const { requireAuth, authorize } = require("../middleware/auth.middleware");

const router = express.Router();

// Public routes
router.get("/", getJobs);
router.get("/:id", getJobById);

// Protected routes (EMPLOYER only)
router.use(requireAuth, authorize("EMPLOYER"));
router.get("/my-jobs", getMyJobs);

router.get("/:jobId/applications", getJobApplicants);
router.post("/", createJob);
router.put("/:id", updateJob);
router.delete("/:id", deleteJob);

module.exports = router;
