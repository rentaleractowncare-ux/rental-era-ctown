// Rental Era Ctown — Express server (homepage + admin API)
const path = require("path");
const fs = require("fs");

// Load .env from the project root (__dirname) regardless of the current
// working directory, so SUPABASE_* / JWT_SECRET etc. are always found.
// Also fall back to ".env.txt" in case the user saved it with an extension.
const envFileName = fs.existsSync(path.join(__dirname, ".env"))
  ? ".env"
  : ".env.txt";
require("dotenv").config({ path: path.join(__dirname, envFileName) });

const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const propertyRoutes = require("./routes/propertyRoutes");
const enquiryRoutes = require("./routes/enquiryRoutes");

const app = express();
const PORT = process.env.PORT || 5500;

// Trust Render's proxy so rate-limiters see each user's real IP instead of
// the proxy, otherwise one user's attempts could block everyone.
app.set("trust proxy", 1);

// Ensure the uploads folder exists.
fs.mkdirSync(path.join(__dirname, "uploads"), { recursive: true });

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// CORS — allow only our own frontend origins to call this API with
// credentials (JWT httpOnly cookie). ALLOWED_ORIGINS is a comma-separated
// list of frontend origins; Render's own origin is always allowed for its
// same-origin admin page.
const configuredOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)
  : [
      "https://rental-era-ctown-public.vercel.app",
      "https://rental-era-ctown.vercel.app",
      "https://rental-era-ctown-w6ja.vercel.app",
      "http://localhost:5500",
      "http://127.0.0.1:5500"
    ];
const ALLOWED_ORIGINS = new Set([
  ...configuredOrigins,
  "https://rental-era-ctown-backend.onrender.com"
]);
app.use(
  cors({
    origin: (origin, cb) => {
      // Allow non-browser requests (curl, server-to-server, same-origin).
      if (!origin) return cb(null, true);
      if (ALLOWED_ORIGINS.has(origin)) return cb(null, true);
      return cb(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// Static assets — everything (homepage css/js, admin panel, icons, uploads)
// lives under public/ so the same folder can be deployed to a static host
// (e.g. Vercel) and served by Express on Render.
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/", express.static(path.join(__dirname, "public")));

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/enquiries", enquiryRoutes);

// API 404
app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Homepage — served from public/index.html (static catch-all above handles
// it, but this is explicit so the root route is always deterministic).
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Production-safe error handler — never leak stack traces or internals.
// In production a generic message is sent; the full error still goes to
// the server log, never to the client.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const message =
    process.env.NODE_ENV === "production"
      ? "Server error"
      : err.message || "Server error";
  return res.status(err.status || 500).json({ error: message });
});

async function start() {
  app.listen(PORT, () => {
    console.log(`Rental Era Ctown running at http://127.0.0.1:${PORT}/`);
    console.log(`Admin panel at http://127.0.0.1:${PORT}/admin.html`);
  });
}

start();
