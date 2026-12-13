const extractToken = (req) => {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    const token = header.split(" ")[1]?.trim();
    if (token) return token;
  }
  if (req.cookies?.jwt) {
    return req.cookies.jwt;
  }
  if (req.cookies?.token) {
    return req.cookies.token;
  }
  return null;
};

module.exports = extractToken;
