const jwt = require("jsonwebtoken");

// Middleware: require a valid httpOnly admin session cookie.
module.exports = function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies.admin_token;
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.adminId = payload.sub;
    next();
  } catch (e) {
    return res.status(401).json({ error: "Unauthorized" });
  }
};
