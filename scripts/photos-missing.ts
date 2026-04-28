import "../src/server/lib/loadEnv.js";
import {
  getActivitiesNeedingPhoto,
  setActivityPhotoName,
} from "../src/server/lib/repo.js";
import { fetchPhotoName } from "../src/server/lib/places.js";

if (!process.env.GOOGLE_PLACES_KEY) {
  console.error("GOOGLE_PLACES_KEY not set in .env");
  process.exit(1);
}

const rows = getActivitiesNeedingPhoto();
if (rows.length === 0) {
  console.log("[photos] nothing to do — every geocoded activity has a photo_name");
  process.exit(0);
}

console.log(`[photos] looking up photos for ${rows.length} activities...`);

let ok = 0;
let miss = 0;
let err = 0;
for (const row of rows) {
  try {
    const photoName = await fetchPhotoName(row.placeId);
    if (photoName) {
      setActivityPhotoName(row.id, photoName);
      console.log(`  ✓ ${row.id}`);
      ok++;
    } else {
      console.log(`  ? ${row.id} (no photos available)`);
      miss++;
    }
  } catch (e) {
    console.log(`  x ${row.id} (${(e as Error).message})`);
    err++;
  }
}

console.log(`[photos] done: ${ok} ok, ${miss} no photos, ${err} errors`);
