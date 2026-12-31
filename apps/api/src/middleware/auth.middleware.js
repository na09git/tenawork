const jwt = require("jsonwebtoken");
const User = require("../repositories/user.repository");
const ApiError = require("../utils/apiError");
const { verifyToken } = require("../utils/generateTokens");
const extractToken = require("../utils/extractToken");

const requireAuth = async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    return next(new ApiError("Unauthorized: No token provided", 401));
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    const message =
      err.name === "TokenExpiredError"
        ? "Access token expired"
        : "Invalid or expired token";
    return next(new ApiError(message, 401));
  }

  const userId = payload.id || payload.sub;
  try {
    const authStatus = await User.findAuthStatusById(userId);
    if (!authStatus) {
      return next(new ApiError("User no longer exists", 401));
    }
    if (authStatus?.is_suspended === true) {
      return next(
        new ApiError(
          "Your account has been suspended. Please contact support.",
          403,
        ),
      );
    }
  } catch (err) {
    return next(err);
  }

  req.user = {
    id: userId,
    email: payload.email,
    role: payload.role,
  };

  return next();
};

const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError("Unauthorized: Authentication required", 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          `Forbidden: ${req.user.role} role does not have access`,
          403,
        ),
      );
    }

    next();
  };
};

const optionalAuth = (req, res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  const payload = verifyToken(token, process.env.JWT_SECRET);
  if (payload) {
    req.user = {
      id: payload.id || payload.sub,
      email: payload.email,
      role: payload.role,
    };
  }

  next();
};

module.exports = {
  requireAuth,
  authorize,
  optionalAuth,
};
