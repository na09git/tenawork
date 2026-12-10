const extractToken = (req) => {
  console.log(
    "Extracting token from request:",
    req.headers.authorization,
    req.cookies,
  );
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    return header.split(" ")[1];
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
};

module.exports = extractToken;
