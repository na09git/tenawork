// ACTION: CREATE
// FILE: src/routes/employees.js
const express = require("express");
const {
  getProfile,
  updateProfile,
} = require("../controllers/employeeController");
const { requireAuth, authorize } = require("../middleware/auth.middleware");
const router = express.Router();

router.use(requireAuth, authorize("EMPLOYEE"));

router.get("/profile", getProfile);
router.put("/profile", updateProfile);

module.exports = router;
