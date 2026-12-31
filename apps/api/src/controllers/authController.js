const bcrypt = require("bcrypt");
const crypto = require("crypto");
const User = require("../repositories/user.repository");
const RefreshToken = require("../repositories/refreshToken.repository");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");
const {
  uploadUserPhoto,
  resizeUserPhoto,
  saveUserPhoto,
} = require("../utils/photoUpload");
const sanitizeUser = require("../utils/sanitizeUser");
const issueSessionForUser = require("../utils/issueSessionForUser");
const {
  REFRESH_COOKIE_NAME,
  REFRESH_MAX_AGE_MS,
  generateAccessToken,
  generateRefreshToken,
  setRefreshCookie,
  clearRefreshCookie,
  verifyToken,
  generateResetToken,
} = require("../utils/generateTokens");
const { sendPasswordResetEmail } = require("../utils/sendPasswordResetEmail");
const { sendVerificationEmail } = require("../utils/sendVerificationEmail");

/* ---------- Auth ---------- */

const register = catchAsync(async (req, res, next) => {
  const { full_name, email, password, role } = req.body || {};

  if (
    [full_name, email, password].some((v) => typeof v !== "string" || !v.trim())
  ) {
    return next(
      new ApiError("Full name, email, and password are required", 400),
    );
  }

  if (password.length < 8) {
    return next(new ApiError("Password must be at least 8 characters", 400));
  }

  if (!["EMPLOYEE", "EMPLOYER"].includes(role)) {
    return next(new ApiError("Role must be EMPLOYEE or EMPLOYER", 400));
  }

  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await User.findByEmail(normalizedEmail);
  if (existingUser) {
    return next(new ApiError("Email is already registered", 409));
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await User.createWithProfile({
    email: normalizedEmail,
    full_name: full_name.trim(),
    hashedPassword,
    role,
  });

  const { accessToken } = await issueSessionForUser(user, res);

  res.status(201).json({
    success: true,
    data: { accessToken, user: sanitizeUser(user) },
  });
});

const login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body || {};

  if (typeof email !== "string" || typeof password !== "string") {
    return next(new ApiError("Email and password are required", 400));
  }

  const user = await User.findByEmail(email.trim().toLowerCase());

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return next(new ApiError("Invalid credentials", 401));
  }

  if (user.is_suspended) {
    return next(
      new ApiError(
        "Your account has been suspended. Please contact support.",
        403,
      ),
    );
  }

  const { accessToken } = await issueSessionForUser(user, res);

  res.json({
    success: true,
    data: { accessToken, user: sanitizeUser(user) },
  });
});

const refresh = catchAsync(async (req, res, next) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!rawToken) {
    clearRefreshCookie(res);
    return next(new ApiError("Refresh token required", 401));
  }

  const decoded = verifyToken(rawToken, process.env.JWT_REFRESH_SECRET);
  if (!decoded?.id || !decoded?.jti) {
    clearRefreshCookie(res);
    return next(new ApiError("Invalid or expired refresh token", 401));
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    clearRefreshCookie(res);
    return next(new ApiError("User no longer exists", 401));
  }
  if (user.is_suspended) {
    clearRefreshCookie(res);
    return next(
      new ApiError(
        "Your account has been suspended. Please contact support.",
        403,
      ),
    );
  }

  const tokenUser = { id: user.id, email: user.email, role: user.role };
  const rotation = await RefreshToken.consumeOrRotate({
    jti: decoded.jti,
    rawToken,
    mintReplacement: async ({ familyId }) => {
      const newJti = crypto.randomUUID();
      const newToken = generateRefreshToken(tokenUser, {
        jti: newJti,
        familyId,
      });
      return {
        newJti,
        newToken,
        expiresAt: new Date(Date.now() + REFRESH_MAX_AGE_MS),
      };
    },
  });

  if (rotation.status === "invalid") {
    clearRefreshCookie(res);
    return next(new ApiError(rotation.reason || "Invalid refresh token", 401));
  }

  if (rotation.status === "reuse_detected") {
    clearRefreshCookie(res);
    return next(
      new ApiError("Refresh token reuse detected. Please sign in again.", 401),
    );
  }

  const accessToken = generateAccessToken(tokenUser);
  if (rotation.status === "rotated") {
    setRefreshCookie(res, rotation.newToken);
  }

  res.json({
    success: true,
    data: { accessToken, user: sanitizeUser(user) },
  });
});

const logout = catchAsync(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];

  if (rawToken) {
    try {
      await RefreshToken.revokeFamilyByToken(rawToken);
    } catch {
      // Clear cookies even if DB lookup/revocation fails
    }
  }

  clearRefreshCookie(res);
  res.json({ success: true, message: "Logged out successfully" });
});

/* ---------- Profile ---------- */

const getMe = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return next(new ApiError("User not found", 404));
  }

  res.json({ success: true, data: sanitizeUser(user) });
});

const updateMe = catchAsync(async (req, res, next) => {
  const id = req.user.id;
  const { full_name, email } = req.body || {};

  const existingUser = await User.findById(id);
  if (!existingUser) {
    return next(new ApiError("User not found", 404));
  }

  const updates = {};

  if (typeof full_name === "string" && full_name.trim()) {
    updates.full_name = full_name.trim();
  }

  if (typeof email === "string" && email.trim()) {
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail !== existingUser.email) {
      const emailTaken = await User.findByEmail(normalizedEmail);
      if (emailTaken) {
        return next(new ApiError("Email is already in use", 409));
      }
      updates.email = normalizedEmail;
      // A new address has to be verified again
      updates.is_email_verified = false;
    }
  }

  if (!req.file && Object.keys(updates).length === 0) {
    return next(new ApiError("Nothing to update", 400));
  }

  // Upload only after validation, so a rejected request keeps the old photo
  if (req.file) {
    updates.photo = await saveUserPhoto(req.file.buffer, id);
  }

  const updatedUser = await User.updateById(id, updates);

  res.json({ success: true, data: sanitizeUser(updatedUser) });
});

const changePassword = catchAsync(async (req, res, next) => {
  const { currentPassword, newPassword } = req.body || {};
  const user = await User.findByIdWithPassword(req.user.id);

  if (!user) {
    return next(new ApiError("User not found", 404));
  }
  if (!(await bcrypt.compare(currentPassword, user.password))) {
    return next(new ApiError("Current password is incorrect", 400));
  }
  if (currentPassword === newPassword) {
    return next(
      new ApiError("New password must be different from current password", 400),
    );
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12);
  await User.updatePassword(req.user.id, hashedPassword);

  res.json({ success: true, message: "Password changed successfully" });
});

/* ---------- Password reset ---------- */

const MIN_FORGOT_PASSWORD_MS = Number(process.env.FORGOT_PASSWORD_MIN_MS || 80);

const hashResetToken = (rawToken) =>
  crypto.createHash("sha256").update(String(rawToken)).digest("hex");

const forgotPassword = catchAsync(async (req, res, next) => {
  const startedAt = Date.now();
  const { email } = req.body || {};

  if (typeof email !== "string" || !email.trim()) {
    return next(new ApiError("Email is required", 400));
  }

  const user = await User.findByEmail(email.trim().toLowerCase());

  if (user) {
    const rawToken = generateResetToken(user.id);
    const tokenHash = hashResetToken(rawToken);

    await User.setResetToken(
      user.id,
      tokenHash,
      new Date(Date.now() + 15 * 60 * 1000),
    );

    // Not awaited, so response time and errors don't reveal if the account exists
    Promise.resolve(sendPasswordResetEmail(user.email, rawToken)).catch((err) =>
      console.error("Password reset email failed:", err),
    );
  }

  const elapsed = Date.now() - startedAt;
  if (elapsed < MIN_FORGOT_PASSWORD_MS) {
    await new Promise((resolve) =>
      setTimeout(resolve, MIN_FORGOT_PASSWORD_MS - elapsed),
    );
  }

  res.status(200).json({
    success: true,
    message:
      "If an account exists for that email, password reset instructions have been sent.",
  });
});

const resetPassword = catchAsync(async (req, res, next) => {
  const { token } = req.params;
  const { password, passwordConfirm } = req.body || {};

  if (typeof password !== "string" || !password) {
    return next(new ApiError("Password is required", 400));
  }

  if (password.length < 8) {
    return next(new ApiError("Password must be at least 8 characters", 400));
  }

  if (passwordConfirm !== undefined && passwordConfirm !== password) {
    return next(new ApiError("Passwords do not match", 400));
  }

  const decoded = verifyToken(token, process.env.JWT_SECRET);
  if (
    !decoded?.id ||
    (decoded.purpose && decoded.purpose !== "password_reset")
  ) {
    return next(new ApiError("Invalid or expired password reset link", 400));
  }

  const tokenHash = hashResetToken(token);
  const user = await User.findByValidResetToken(decoded.id, tokenHash);
  if (!user) {
    return next(new ApiError("Invalid or expired password reset link", 400));
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const updated = await User.updatePassword(user.id, hashedPassword, tokenHash);
  if (!updated) {
    return next(new ApiError("Invalid or expired password reset link", 400));
  }

  // Revoke all active refresh token families so every existing session is logged out
  await RefreshToken.revokeAllForUser(user.id);

  res.status(200).json({
    success: true,
    message: "Password reset successful. You can now sign in.",
  });
});

/* ---------- Email verification ---------- */

const OTP_TTL_MS = 15 * 60 * 1000;

const sendVerificationOtp = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return next(new ApiError("User not found", 404));
  }

  if (user.is_email_verified) {
    return res.json({
      success: true,
      alreadyVerified: true,
      message: "Email is already verified",
      data: { is_email_verified: true },
    });
  }

  const code = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  const issued = await User.setEmailVerificationOtp(user.id, code, expiresAt);
  if (!issued) {
    return next(new ApiError("Please wait before requesting another verification code", 429));
  }

  try {
    await sendVerificationEmail(user.email, code);
  } catch (error) {
    await User.clearEmailVerificationOtp(user.id, code);
    throw error;
  }

  res.json({
    success: true,
    message: "Verification code sent to your email",
    data: { expiresInMinutes: 15 },
  });
});

const verifyEmail = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return next(new ApiError("User not found", 404));
  }

  if (user.is_email_verified) {
    return res.json({
      success: true,
      message: "Email is already verified",
      data: { user: sanitizeUser(user), is_email_verified: true },
    });
  }

  const cleanCode = String(req.body?.code || "").trim();

  const verifiedUser = await User.verifyEmailWithOtp(user.id, cleanCode);
  if (!verifiedUser) {
    return next(new ApiError("Invalid or expired verification code", 400));
  }

  res.json({
    success: true,
    message: "Email verified successfully",
    data: {
      user: sanitizeUser(verifiedUser),
      is_email_verified: true,
    },
  });
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  getMe,
  updateMe,
  changePassword,
  forgotPassword,
  resetPassword,
  uploadUserPhoto,
  sendVerificationOtp,
  verifyEmail,
  resizeUserPhoto,
};
