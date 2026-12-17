const express = require("express");
const {
  register,
  login,
  refresh,
  logout,
  updateMe,
  changePassword,
  getMe,
  forgotPassword,
  resetPassword,
  uploadUserPhoto,
  sendVerificationOtp,
  verifyEmail,
  resizeUserPhoto,
} = require("../controllers/authController");
const {
  registerValidation,
  loginValidation,
  updateMeValidation,
  changePasswordValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
  verifyEmailValidation,
} = require("../validator/auth.validator");
const {
  authLimiter,
  forgotPasswordLimiter,
  refreshLimiter,
} = require("../middleware/rateLimit.middleware");
const {
  requireCsrfAndOrigin,
} = require("../middleware/csrfProtection.middleware");
const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

// Public auth routes
router.post("/register", authLimiter, registerValidation, register);
router.post("/login", authLimiter, loginValidation, login);
router.post("/refresh", refreshLimiter, requireCsrfAndOrigin, refresh);
router.post("/logout", requireCsrfAndOrigin, logout);

router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  forgotPasswordValidation,
  forgotPassword,
);
router.post(
  "/reset-password/:token",
  authLimiter,
  resetPasswordValidation,
  resetPassword,
);

// Protected user routes
router.get("/me", requireAuth, getMe);
router.patch(
  "/updateMe",
  requireAuth,
  authLimiter,
  uploadUserPhoto,
  resizeUserPhoto,
  updateMeValidation,
  updateMe,
);
router.put(
  "/change-password",
  requireAuth,
  authLimiter,
  changePasswordValidation,
  changePassword,
);
router.post(
  "/send-verification-otp",
  requireAuth,
  authLimiter,
  sendVerificationOtp,
);
router.post(
  "/verify-email",
  requireAuth,
  authLimiter,
  verifyEmailValidation,
  verifyEmail,
);

module.exports = router;
