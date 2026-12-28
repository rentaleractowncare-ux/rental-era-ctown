const express = require("express");
const rateLimit = require("express-rate-limit");
const requireAuth = require("../middleware/auth");
const {
  listEnquiries,
  insertEnquiry,
  updateEnquiryStatus,
  deleteEnquiry
} = require("../services/db");

const router = express.Router();

// Rate limit public enquiry submission to keep spam out of the database.
// Max 10 enquiries per IP per 15 minutes.
const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many enquiries. Please try again later." }
});

const STATUSES = ["New", "Contacted", "Booked", "Closed"];

// Server-side validation + sanitization for an enquiry.
function sanitizeEnquiry(body) {
  const roomType = String(body.roomType || "").trim().slice(0, 80);
  const budget = String(body.budget || "").trim().slice(0, 60);
  const iam = Array.isArray(body.iam)
    ? body.iam.map((x) => String(x).trim()).filter(Boolean).slice(0, 8)
    : [];
  const moveIn = String(body.moveIn || "").trim().slice(0, 20);
  const requirements = String(body.requirements || "").trim().slice(0, 1000);

  const errors = [];
  if (!roomType) errors.push("Room type is required");
  if (!budget) errors.push("Budget is required");
  if (!iam.length) errors.push("Please select who you are");
  if (!moveIn) errors.push("Move-in date is required");

  return {
    data: { room_type: roomType, budget, iam, move_in: moveIn, requirements },
    errors
  };
}

// POST /api/enquiries — public. Used by the homepage enquiry form.
// Only the form data is stored; no visitor PII beyond what they typed.
router.post("/", enquiryLimiter, async (req, res) => {
  const { data, errors } = sanitizeEnquiry(req.body);
  if (errors.length) return res.status(400).json({ error: errors.join(", ") });

  try {
    const saved = await insertEnquiry(data);
    return res.status(201).json(saved);
  } catch (e) {
    // If the table isn't created yet, respond gracefully — never block the user.
    return res.status(501).json({ error: "Enquiry storage unavailable" });
  }
});

// Everything below requires an authenticated admin session.
router.use(requireAuth);

// GET /api/enquiries — list all enquiries (admin only)
router.get("/", async (req, res) => {
  try {
    const list = await listEnquiries();
    return res.json(list);
  } catch (e) {
    return res.status(500).json({ error: "Server error" });
  }
});

// PATCH /api/enquiries/:id/status — update status (admin only)
router.patch("/:id/status", async (req, res) => {
  const status = String(req.body.status || "").trim();
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }
  try {
    const updated = await updateEnquiryStatus(req.params.id, status);
    return res.json(updated);
  } catch (e) {
    return res.status(500).json({ error: "Could not update status" });
  }
});

// DELETE /api/enquiries/:id (admin only)
router.delete("/:id", async (req, res) => {
  try {
    await deleteEnquiry(req.params.id);
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: "Could not delete enquiry" });
  }
});

module.exports = router;
