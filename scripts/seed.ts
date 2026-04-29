import "../src/server/lib/loadEnv.js";
import path from "node:path";
import { parseArgs } from "node:util";
import { parseCsv } from "../src/server/lib/csv.js";
import { db } from "../src/server/lib/db.js";
import {
  createActivity,
  findActivityByNaturalKey,
  isCsvSeen,
  markCsvSeen,
  setActivityCoords,
  setActivityPhotoName,
} from "../src/server/lib/repo.js";
import { fetchPhotoName, geocode } from "../src/server/lib/places.js";

const { values } = parseArgs({
  options: {
    csv: { type: "string" },
    city: { type: "string" },
    year: { type: "string", default: "2026" },
    reset: { type: "boolean", default: false },
    "skip-geocode": { type: "boolean", default: false },
  },
});

if (!values.csv) {
  console.error("Usage: npm run seed -- --csv <path> --city <name> [--year 2026] [--reset] [--skip-geocode]");
  process.exit(1);
}

const csvPath = path.resolve(values.csv);
const city = values.city ?? path.basename(csvPath, ".csv");
const year = parseInt(values.year ?? "2026", 10);

if (values.reset) {
  console.log("[seed] resetting all data");
  db.exec("DELETE FROM activity; DELETE FROM day; DELETE FROM csv_seen;");
}

const { activities, warnings } = parseCsv(csvPath, city, year);
for (const w of warnings) console.warn(`[seed] WARN: ${w}`);

let inserted = 0;
let skipped = 0;
let suppressed = 0;
const newIds: { id: string; query: string; city: string }[] = [];

for (const a of activities) {
  if (isCsvSeen(a.date, a.name)) {
    suppressed++;
    continue;
  }
  const existing = findActivityByNaturalKey(a.date, a.name);
  if (existing) {
    markCsvSeen(a.date, a.name);
    skipped++;
    continue;
  }
  const created = createActivity(a);
  markCsvSeen(a.date, a.name);
  inserted++;
  newIds.push({
    id: created.id,
    query: created.locationLabel ?? created.name,
    city: created.location,
  });
}

console.log(
  `[seed] inserted=${inserted} skipped=${skipped} suppressed=${suppressed}`,
);

if (!values["skip-geocode"] && process.env.GOOGLE_PLACES_KEY && newIds.length > 0) {
  console.log(`[seed] geocoding ${newIds.length} activities...`);
  for (const item of newIds) {
    try {
      const result = await geocode(item.query, item.city);
      if (!result) {
        process.stdout.write("?");
        continue;
      }
      setActivityCoords(item.id, result.lat, result.lon, result.placeId);
      if (result.placeId) {
        const photoName = await fetchPhotoName(result.placeId);
        if (photoName) setActivityPhotoName(item.id, photoName);
      }
      process.stdout.write(".");
    } catch {
      process.stdout.write("x");
    }
  }
  process.stdout.write("\n");
  console.log("[seed] geocoding + photos done");
}
