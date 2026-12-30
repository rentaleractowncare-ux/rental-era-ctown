const express = require("express");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { findAdminByUsername } = require("../services/db");
const requireAuth = require("../middleware/auth");

const router = express.Router();

// Cookie options that work both locally (http) and in production behind a
// proxy (Vercel frontend -> Render backend). Instead of trusting NODE_ENV,
// we detect the actual request scheme: an HTTPS request (Render always is)
// needs SameSite=None + Secure, otherwise the browser DROPS the cookie on the
// cross-site XHR and the login appears to fail with "Unauthorized".
function cookieOptions(req) {
  const viaProxy = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  const isHttps = req.secure || viaProxy === "https";
  return {
    httpOnly: true,
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
    path: "/"
  };
}

// Rate limit login to slow down brute-force attempts.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,                  // 20 attempts per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please try again later." }
});

// POST /api/auth/login
router.post("/login", loginLimiter, async (req, res) => {
  const username = String(req.body.username || "").trim().slice(0, 64);
  const password = String(req.body.password || "");

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }

  let admin;
  try {
    admin = await findAdminByUsername(username);
  } catch (e) {
    return res.status(500).json({ error: "Server error" });
  }

  const valid = admin && (await bcrypt.compare(password, admin.password_hash));
  if (!valid) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  // Fail loudly (and clearly) if the server is not configured.
  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is missing — set it in the environment.");
    return res.status(500).json({ error: "Server not configured: JWT_SECRET missing" });
  }

  const token = jwt.sign({ sub: String(admin.id) }, process.env.JWT_SECRET, {
    expiresIn: "2h"
  });

  res.cookie("admin_token", token, {
    ...cookieOptions(req),
    maxAge: 2 * 60 * 60 * 1000 // 2 hours
  });

  return res.json({ ok: true });
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  // Options must match the ones used when setting the cookie, otherwise the
  // browser keeps the old one.
  res.clearCookie("admin_token", cookieOptions(req));
  return res.json({ ok: true });
});

// GET /api/auth/me — returns 200 if logged in, else 401.
router.get("/me", requireAuth, (req, res) => {
  return res.json({ ok: true });
});

module.exports = router;
