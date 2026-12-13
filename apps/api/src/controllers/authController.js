const bcrypt = require("bcrypt");
const User = require("../repositories/user.repository");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");
const { generateTokens, verifyToken } = require("../utils/generateTokens");

const register = catchAsync(async (req, res, next) => {
  const { full_name, email, password, role } = req.body;
  if (!["EMPLOYEE", "EMPLOYER"].includes(role)) {
    return next(new ApiError("Role must be EMPLOYEE or EMPLOYER", 400));
  }
  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await User.createWithProfile({
    email,
    full_name,
    hashedPassword,
    role,
  });
  const tokens = generateTokens(user, res);

  res.status(201).json({
    success: true,
    data: { ...tokens, user },
  });
});

const login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new ApiError("Email and password are required", 400));
  }

  const user = await User.findByEmail(email);

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return next(new ApiError("Invalid credentials", 401));
  }

  const tokens = generateTokens(user, res);
  delete user.password;

  res.json({
    success: true,
    data: { ...tokens, user },
  });
});

const refresh = catchAsync(async (req, res, next) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return next(new ApiError("Refresh token required", 401));
  }

  const decoded = verifyToken(refreshToken, process.env.JWT_REFRESH_SECRET);
  if (!decoded) {
    return next(new ApiError("Invalid or expired refresh token", 401));
  }

  const { accessToken, refreshToken: newRefreshToken } = generateTokens(
    {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    },
    res,
  );

  res.json({
    success: true,
    data: {
      accessToken,
      refreshToken: newRefreshToken,
    },
  });
});

const logout = catchAsync(async (req, res) => {
  res.clearCookie("jwt", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  res.json({
    success: true,
    message: "Logged out successfully",
  });
});

module.exports = { register, login, refresh, logout };
