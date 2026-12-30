// Creates (or updates) the first admin from values in .env.
// Usage: npm run seed
//
// Uses the SAME env file resolution as server.js so the seeded password always
// matches what the running server compares against.
const path = require("path");
const fs = require("fs");
const envFile = fs.existsSync(path.join(__dirname, ".env")) ? ".env" : ".env.txt";
require("dotenv").config({ path: path.join(__dirname, envFile) });

const bcrypt = require("bcryptjs");
const { findAdminByUsername, upsertAdmin } = require("./services/db");

async function seed() {
  const username = (process.env.ADMIN_USERNAME || "").trim();
  const password = process.env.ADMIN_PASSWORD || "";

  if (!username || !password) {
    console.error("Error: ADMIN_USERNAME and ADMIN_PASSWORD must be set in .env");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("Error: ADMIN_PASSWORD must be at least 8 characters long");
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await findAdminByUsername(username).catch(() => null);
  if (existing) {
    console.log(`Admin '${username}' already exists. Updating password...`);
  }

  await upsertAdmin(username, passwordHash);

  console.log(`Admin '${username}' is ready. You can now log in at /admin.html`);
}

seed().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
