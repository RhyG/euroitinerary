import "../src/server/lib/loadEnv.js";
import { db } from "../src/server/lib/db.js";
import {
  setActivityCoords,
  setActivityPhotoName,
} from "../src/server/lib/repo.js";
import { fetchPhotoName, geocode } from "../src/server/lib/places.js";

if (!process.env.GOOGLE_PLACES_KEY) {
  console.error("GOOGLE_PLACES_KEY not set in .env");
  process.exit(1);
}

interface Row {
  id: string;
  name: string;
  location_label: string | null;
  city: string;
}

const rows = db
  .prepare<[], Row>(
    `SELECT a.id, a.name, a.location_label, d.location AS city
     FROM activity a JOIN day d ON d.id = a.day_id
     WHERE a.lat IS NULL`,
  )
  .all();

if (rows.length === 0) {
  console.log("[geocode] nothing to do — all activities have coords");
  process.exit(0);
}

console.log(`[geocode] geocoding ${rows.length} activities...`);

let ok = 0;
let miss = 0;
let err = 0;
for (const row of rows) {
  const query = row.location_label ?? row.name;
  try {
    const result = await geocode(query, row.city);
    if (!result) {
      console.log(`  ? ${query} (no result)`);
      miss++;
      continue;
    }
    setActivityCoords(row.id, result.lat, result.lon, result.placeId);
    let photoMark = "";
    if (result.placeId) {
      const photoName = await fetchPhotoName(result.placeId);
      if (photoName) {
        setActivityPhotoName(row.id, photoName);
        photoMark = " 📸";
      }
    }
    console.log(`  ✓ ${query}${photoMark}`);
    ok++;
  } catch (e) {
    console.log(`  x ${query} (${(e as Error).message})`);
    err++;
  }
}

console.log(`[geocode] done: ${ok} ok, ${miss} no result, ${err} errors`);
