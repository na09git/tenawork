const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { query } = require("../config/db");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");
const generateTokens = require("../utils/generateTokens");

const register = catchAsync(async (req, res, next) => {
  const { email, password, role } = req.body;

  const hashedPassword = await bcrypt.hash(password, 12);

  const userResult = await query(
    `INSERT INTO users (email, password, role) VALUES ($1, $2, $3) RETURNING id, email, role, created_at, updated_at`,
    [email, hashedPassword, role],
  );

  const user = userResult.rows[0];

  if (role === "EMPLOYEE") {
    await query(`INSERT INTO employee_profiles (user_id) VALUES ($1)`, [
      user.id,
    ]);
  } else if (role === "EMPLOYER") {
    await query(`INSERT INTO employer_profiles (user_id) VALUES ($1)`, [
      user.id,
    ]);
  }

  const tokens = generateTokens(user);

  res.status(201).json({
    success: true,
    data: {
      ...tokens,
      user,
    },
  });
});

const login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  const result = await query(`SELECT * FROM users WHERE email = $1`, [email]);

  if (result.rows.length === 0) {
    return next(new ApiError("Invalid credentials", 401));
  }

  const user = result.rows[0];
  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    return next(new ApiError("Invalid credentials", 401));
  }

  const tokens = generateTokens(user);

  delete user.password;

  res.json({
    success: true,
    data: {
      ...tokens,
      user,
    },
  });
});

const refresh = catchAsync(async (req, res, next) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return next(new ApiError("Refresh token required", 401));
  }

  const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

  const payload = { id: decoded.id, email: decoded.email, role: decoded.role };
  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "15m",
  });

  res.json({
    success: true,
    data: {
      accessToken,
    },
  });
});

module.exports = {
  register,
  login,
  refresh,
};
