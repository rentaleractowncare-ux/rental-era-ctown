// Thin data-access layer over Supabase.
const { getClient } = require("./supabase");

function supabase() {
  return getClient();
}

// Normalize a property row so `photos` always exists as an array.
// Legacy rows only have a single `image` -> we promote it to photos[0].
function normalizeRow(row) {
  if (!row) return row;
  let photos = Array.isArray(row.photos) ? row.photos : [];
  if (photos.length === 0 && row.image) photos = [row.image];
  return { ...row, photos: photos.filter(Boolean) };
}

async function listProperties() {
  const { data, error } = await supabase()
    .from("properties")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []).map(normalizeRow);
}

async function getProperty(id) {
  const { data, error } = await supabase()
    .from("properties")
    .select("*")
    .eq("id", id)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null; // not found
    throw error;
  }
  return normalizeRow(data);
}

async function insertProperty(fields) {
  const { data, error } = await supabase()
    .from("properties")
    .insert(fields)
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function updateProperty(id, fields) {
  const { data, error } = await supabase()
    .from("properties")
    .update(fields)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function deleteProperty(id) {
  const { error } = await supabase()
    .from("properties")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

async function findAdminByUsername(username) {
  const { data, error } = await supabase()
    .from("admins")
    .select("*")
    .eq("username", username)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

async function upsertAdmin(username, passwordHash) {
  const { data, error } = await supabase()
    .from("admins")
    .upsert({ username, password_hash: passwordHash }, { onConflict: "username" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/* ---- Enquiries ---- */
async function listEnquiries() {
  const { data, error } = await supabase()
    .from("enquiries")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

async function insertEnquiry(fields) {
  const { data, error } = await supabase()
    .from("enquiries")
    .insert(fields)
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function updateEnquiryStatus(id, status) {
  const { data, error } = await supabase()
    .from("enquiries")
    .update({ status })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function deleteEnquiry(id) {
  const { error } = await supabase()
    .from("enquiries")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

module.exports = {
  listProperties,
  getProperty,
  insertProperty,
  updateProperty,
  deleteProperty,
  findAdminByUsername,
  upsertAdmin,
  listEnquiries,
  insertEnquiry,
  updateEnquiryStatus,
  deleteEnquiry
};
