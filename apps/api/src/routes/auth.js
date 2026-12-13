const express = require("express");
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const {
  register,
  login,
  refresh,
  logout,
} = require("../controllers/authController");
const { authLimiter } = require("../middleware/rateLimit.middleware");

const router = express.Router();

router.post(
  "/register",
  authLimiter,
  validate([
    body("full_name").notEmpty().withMessage("Full name is required"),
    body("email").isEmail().withMessage("Valid email is required"),
    body("password")
      .isLength({ min: 6 })
      .withMessage("Password must be at least 6 characters"),
    body("role")
      .isIn(["EMPLOYEE", "EMPLOYER"])
      .withMessage("Role must be EMPLOYEE or EMPLOYER"),
  ]),
  register,
);

router.post(
  "/login",
  authLimiter,
  validate([
    body("email").isEmail().withMessage("Valid email is required"),
    body("password").notEmpty().withMessage("Password is required"),
  ]),
  login,
);

router.post(
  "/refresh",
  validate([
    body("refreshToken").notEmpty().withMessage("Refresh token is required"),
  ]),
  refresh,
);

router.post("/logout", logout);

module.exports = router;
