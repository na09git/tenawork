const extractToken = (req) => {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    const token = header.split(" ")[1]?.trim();
    if (token) return token;
  }
  return null;
};

module.exports = extractToken;
