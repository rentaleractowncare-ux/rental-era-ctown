// Supabase client for the backend.
// Uses the SERVICE_ROLE key — this is server-side ONLY and must NEVER
// be exposed to the frontend.
const { createClient } = require("@supabase/supabase-js");

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Warning: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set in .env");
  console.error("The homepage will still load, but database calls will fail.");
  console.error("Set them and run: npm run seed");
}

// Lazy client: created on first real use so the server can boot even when
// env vars are missing (homepage/static still work).
let client = null;
function getClient() {
  if (client) return client;
  if (!url || !serviceKey) {
    throw new Error("Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env");
  }
  // persistSession/autoRefreshToken disabled: stateless server client.
  client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  return client;
}

module.exports = { getClient };
