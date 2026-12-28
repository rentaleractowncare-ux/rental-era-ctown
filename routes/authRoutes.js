const express = require("express");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { findAdminByUsername } = require("../services/db");
const requireAuth = require("../middleware/auth");

const router = express.Router();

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

  const token = jwt.sign({ sub: String(admin.id) }, process.env.JWT_SECRET, {
    expiresIn: "2h"
  });

  // Cross-origin cookie: frontend (Vercel) and backend (Render) are
  // different domains, so production must use SameSite=None + Secure.
  // On localhost (http) we keep Lax so the cookie is still saved.
  const isProd = process.env.NODE_ENV === "production";
  res.cookie("admin_token", token, {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    maxAge: 2 * 60 * 60 * 1000 // 2 hours
  });

  return res.json({ ok: true });
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  const isProd = process.env.NODE_ENV === "production";
  res.clearCookie("admin_token", {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd
  });
  return res.json({ ok: true });
});

// GET /api/auth/me — returns 200 if logged in, else 401.
router.get("/me", requireAuth, (req, res) => {
  return res.json({ ok: true });
});

module.exports = router;
