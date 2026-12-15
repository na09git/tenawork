const jwt = require("jsonwebtoken");

const generateTokens = (user, res) => {
  const payload = { id: user.id, email: user.email, role: user.role };

  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "15m",
  });

  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  });

  const cookieDays = Number(process.env.JWT_COOKIES_EXPIRES_IN) || 7;
  const cookiesOption = {
    expires: new Date(Date.now() + cookieDays * 24 * 60 * 60 * 1000),
    httpOnly: true,
    sameSite: "lax",
  };

  if (process.env.NODE_ENV === "production") {
    cookiesOption.secure = true;
  }

  res.cookie("jwt", accessToken, cookiesOption);

  return { accessToken, refreshToken };
};

const verifyToken = (token, secret) => {
  try {
    return jwt.verify(token, secret);
  } catch (err) {
    return null;
  }
};

// i will do later nor for place holder
const generateResetToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: "15m",
  });
module.exports = { generateTokens, verifyToken, generateResetToken };
