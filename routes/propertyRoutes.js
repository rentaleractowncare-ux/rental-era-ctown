const express = require("express");
const requireAuth = require("../middleware/auth");
const upload = require("../middleware/upload");
const { CATEGORIES, FURNISHING, SHARING } = require("../utils/admin");
const { listProperties, getProperty, insertProperty, updateProperty, deleteProperty } = require("../services/db");

const router = express.Router();

// Wrap multer so its errors (wrong type / too large) come back as clean 400s.
function multiUpload() {
  return (req, res, next) => {
    upload.array("photos", 20)(req, res, (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({ error: "Photo too large. Maximum 2MB per photo." });
        }
        if (err.code === "LIMIT_UNEXPECTED_FILE") {
          return res.status(400).json({ error: "Too many photos. Maximum 20 allowed." });
        }
        return res.status(400).json({ error: err.message });
      }
      next();
    });
  };
}

// GET /api/properties — public, used by the homepage.
router.get("/", async (req, res) => {
  try {
    const props = await listProperties();
    return res.json(props);
  } catch (e) {
    return res.status(500).json({ error: "Server error" });
  }
});

// Everything below requires an authenticated admin session.
router.use(requireAuth);

// Build the final ordered photos array from the client order + uploaded files.
// photosJson is a JSON array where each entry is either an existing "/uploads/..."
// URL or the sentinel "__NEW_FILE__" for a freshly uploaded file (in order).
function buildPhotos(req, existingPhotos) {
  const files = Array.isArray(req.files) ? req.files : [];
  if (files.length > 20) return { photos: [], overLimit: true };

  let order = [];
  try { order = JSON.parse(req.body.photosJson || "[]"); } catch (e) { order = []; }

  const out = [];
  let fi = 0;
  if (Array.isArray(order) && order.length) {
    for (const item of order) {
      if (item === "__NEW_FILE__") {
        if (files[fi]) { out.push("/uploads/" + files[fi].filename); fi++; }
      } else if (typeof item === "string" && /^\/uploads\//.test(item)) {
        if (existingPhotos.includes(item)) out.push(item);
      }
    }
    // Defensive: any un-referenced uploaded files still get appended.
    while (fi < files.length) { out.push("/uploads/" + files[fi].filename); fi++; }
  } else {
    files.forEach((f) => out.push("/uploads/" + f.filename));
  }

  return { photos: out.filter(Boolean), overLimit: false };
}

// Server-side validation + sanitization.
function sanitizeBody(req, existingPhotos) {
  const body = req.body;
  const category = String(body.category || "").trim();
  const title = String(body.title || "").trim().slice(0, 120);
  const rent = Number(body.rent);
  const deposit = Number(body.deposit);
  const furnishing = String(body.furnishing || "").trim();
  const sharing = String(body.sharing || "").trim();
  const available = body.available === "false" || body.available === false ? false : true;
  const location = String(body.location || "").trim().slice(0, 160);
  const description = String(body.description || "").trim().slice(0, 500);

  const { photos, overLimit } = buildPhotos(req, existingPhotos);

  const errors = [];
  if (overLimit) errors.push("Maximum 20 photos allowed");
  if (photos.length === 0) errors.push("Kam se kam 1 photo add karo");
  if (!title) errors.push("Title is required");
  if (!CATEGORIES.includes(category)) errors.push("Category is invalid");
  if (!Number.isFinite(rent) || rent < 0) errors.push("Rent must be a non-negative number");
  if (!Number.isFinite(deposit) || deposit < 0) errors.push("Security deposit must be a non-negative number");
  if (!FURNISHING.includes(furnishing)) errors.push("Furnishing is invalid");
  if (!SHARING.includes(sharing)) errors.push("Sharing is invalid");
  if (!location) errors.push("Location is required");

  // Keep the legacy single-image column synced to the cover photo for backward-compat.
  const image = photos[0] || "";

  return {
    data: { title, category, rent, deposit, furnishing, sharing, available, location, description, photos, image },
    errors
  };
}

// POST /api/properties — create (protected)
router.post("/", multiUpload(), async (req, res) => {
  const { data, errors } = sanitizeBody(req, []);
  if (errors.length) return res.status(400).json({ error: errors.join(", ") });
  try {
    const prop = await insertProperty(data);
    return res.status(201).json(prop);
  } catch (e) {
    return res.status(500).json({ error: "Could not save property" });
  }
});

// PUT /api/properties/:id — update (protected)
router.put("/:id", multiUpload(), async (req, res) => {
  let existing;
  try {
    existing = await getProperty(req.params.id);
  } catch (e) {
    return res.status(400).json({ error: "Invalid property id" });
  }
  if (!existing) return res.status(404).json({ error: "Property not found" });

  const existingPhotos = Array.isArray(existing.photos) ? existing.photos : (existing.image ? [existing.image] : []);
  const { data, errors } = sanitizeBody(req, existingPhotos);
  if (errors.length) return res.status(400).json({ error: errors.join(", ") });

  try {
    const updated = await updateProperty(req.params.id, data);
    return res.json(updated);
  } catch (e) {
    return res.status(500).json({ error: "Could not update property" });
  }
});

// PATCH /api/properties/:id/availability — toggle available / full (protected)
router.patch("/:id/availability", async (req, res) => {
  try {
    const existing = await getProperty(req.params.id);
    if (!existing) return res.status(404).json({ error: "Property not found" });
    const updated = await updateProperty(req.params.id, { available: !existing.available });
    return res.json(updated);
  } catch (e) {
    return res.status(500).json({ error: "Could not update availability" });
  }
});

// DELETE /api/properties/:id (protected)
router.delete("/:id", async (req, res) => {
  try {
    await deleteProperty(req.params.id);
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: "Could not delete property" });
  }
});

module.exports = router;
