// One-off cleanup: remove a specific photo URL from every listing.
// Reports counts only — never prints secrets.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const { getClient } = require("./services/supabase");

const PHOTO = "/uploads/prop-1798270983322-475962481.jpeg";

(async () => {
  const db = getClient();
  const { data: rows, error } = await db.from("properties").select("id, photos, image");
  if (error) { console.log("FAIL:select", error.message); process.exit(1); }

  let idsUpdated = 0;
  for (const row of rows || []) {
    let photos = Array.isArray(row.photos) ? row.photos : [];
    let changed = false;
    if (photos.includes(PHOTO)) {
      photos = photos.filter((p) => p !== PHOTO);
      changed = true;
    }
    // Keep legacy image column synced to cover photo.
    if (row.image === PHOTO) changed = true;
    if (changed) {
      const { error: upErr } = await db
        .from("properties")
        .update({ photos, image: photos[0] || row.image || "" })
        .eq("id", row.id);
      if (upErr) { console.log("FAIL:update", row.id, upErr.message); }
      else idsUpdated++;
    }
  }
  console.log("RESULT rows_scanned=" + (rows || []).length + " listings_updated=" + idsUpdated);
  process.exit(0);
})();
