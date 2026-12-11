const express = require("express");
const {
  getEmployeeMatches,
  getEmployerMatches,
  dismissMatch,
  restoreMatch,
} = require("../controllers/matchController");
const { requireAuth, authorize } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(requireAuth);

router.post("/employee", authorize("EMPLOYEE"), getEmployeeMatches);
router.post("/employer", authorize("EMPLOYER"), getEmployerMatches);
router.post("/dismiss", authorize("EMPLOYEE"), dismissMatch);
router.post("/restore", authorize("EMPLOYEE"), restoreMatch);

module.exports = router;
