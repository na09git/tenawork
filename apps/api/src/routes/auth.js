const express = require("express");
const {
  register,
  login,
  refresh,
  logout,
  updateMe,
  getMe,
  forgotPassword,
  resetPassword,
  uploadUserPhoto,
  sendVerificationOtp,
  verifyEmail,
} = require("../controllers/authController");
const {
  registerValidation,
  loginValidation,
  refreshValidation,
  updateMeValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
  verifyEmailValidation,
} = require("../validator/auth.validator");
const {
  authLimiter,
  forgotPasswordLimiter,
} = require("../middleware/rateLimit.middleware");
const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

// Public auth routes
router.post("/register", authLimiter, registerValidation, register);
router.post("/login", authLimiter, loginValidation, login);
router.post("/refresh", refreshValidation, refresh);
router.post("/logout", logout);

router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  forgotPasswordValidation,
  forgotPassword,
);
router.post("/reset-password/:token", resetPasswordValidation, resetPassword);

// Protected user routes
router.get("/me", requireAuth, getMe);
router.patch("/updateMe", requireAuth, authLimiter, uploadUserPhoto, updateMeValidation, updateMe);
router.post("/send-verification-otp", requireAuth, authLimiter, sendVerificationOtp);
router.post("/verify-email", requireAuth, authLimiter, verifyEmailValidation, verifyEmail);

module.exports = router;
