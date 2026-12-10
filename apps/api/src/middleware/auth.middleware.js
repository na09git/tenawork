const ApiError = require("../utils/apiError");
const { verifyToken } = require("../utils/generateTokens");
const extractToken = require("../utils/extractToken");

const requireAuth = (req, res, next) => {
  const token = extractToken(req);
  console.log("variable", process.env.JWT_ACCESS_SECRET);
  if (!token) {
    return next(new ApiError("Unauthorized: No token provided", 401));
  }

  const payload = verifyToken(token, process.env.JWT_ACCESS_SECRET);
  if (!payload) {
    return next(new ApiError("Invalid or expired token", 401));
  }

  req.user = {
    id: payload.id || payload.sub,
    email: payload.email,
    role: payload.role,
  };

  next();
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

  const payload = verifyToken(token, process.env.JWT_ACCESS_SECRET);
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
