const crypto = require("crypto");
const RefreshToken = require("../repositories/refreshToken.repository");
const {
  REFRESH_MAX_AGE_MS,
  generateAccessToken,
  generateRefreshToken,
  setRefreshCookie,
} = require("./generateTokens");

const issueSessionForUser = async (user, res) => {
  // Opportunistically purge expired or old revoked rows
  await RefreshToken.purgeExpiredOrStale().catch(() => {});

  const familyId = crypto.randomUUID();
  const jti = crypto.randomUUID();
  const tokenUser = { id: user.id, email: user.email, role: user.role };
  const accessToken = generateAccessToken(tokenUser);
  const refreshToken = generateRefreshToken(tokenUser, { jti, familyId });
  const expiresAt = new Date(Date.now() + REFRESH_MAX_AGE_MS);

  await RefreshToken.createToken({
    id: jti,
    userId: user.id,
    familyId,
    rawToken: refreshToken,
    expiresAt,
  });

  setRefreshCookie(res, refreshToken);
  return { accessToken };
};
module.exports = issueSessionForUser;
