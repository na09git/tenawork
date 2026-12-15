const jwt = require("jsonwebtoken");

const REFRESH_COOKIE_NAME = "tenawork_refresh";
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function getCookieSameSite() {
  const raw = String(process.env.AUTH_COOKIE_SAME_SITE || "lax")
    .trim()
    .toLowerCase();
  if (["lax", "strict", "none"].includes(raw)) return raw;
  return "lax";
}

function getRefreshCookieOptions() {
  const sameSite = getCookieSameSite();
  const options = {
    httpOnly: true,
    sameSite,
    secure: process.env.NODE_ENV === "production" || sameSite === "none",
    path: `/api/${process.env.VERSION || "v1"}/auth`,
    maxAge: REFRESH_MAX_AGE_MS,
  };

  const domain = process.env.AUTH_COOKIE_DOMAIN?.trim();
  if (domain) {
    options.domain = domain;
  }

  return options;
}

const generateAccessToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "15m",
    },
  );

const generateRefreshToken = (user, { jti, familyId }) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role, jti, familyId },
    process.env.JWT_REFRESH_SECRET,
    {
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
    },
  );

const setRefreshCookie = (res, refreshToken) => {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
};

const clearRefreshCookie = (res) => {
  const { maxAge, ...clearOpts } = getRefreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE_NAME, clearOpts);

  // Also clear any legacy access-token cookie from earlier builds
  const legacyOpts = {
    httpOnly: true,
    sameSite: clearOpts.sameSite,
    secure: clearOpts.secure,
    path: "/",
  };
  if (clearOpts.domain) {
    legacyOpts.domain = clearOpts.domain;
  }
  res.clearCookie("jwt", legacyOpts);
};

const verifyToken = (token, secret) => {
  try {
    return jwt.verify(token, secret);
  } catch {
    return null;
  }
};

const generateResetToken = (id) =>
  jwt.sign({ id, purpose: "password_reset" }, process.env.JWT_SECRET, {
    expiresIn: "15m",
  });

module.exports = {
  REFRESH_COOKIE_NAME,
  REFRESH_MAX_AGE_MS,
  getCookieSameSite,
  getRefreshCookieOptions,
  generateAccessToken,
  generateRefreshToken,
  setRefreshCookie,
  clearRefreshCookie,
  verifyToken,
  generateResetToken,
};
