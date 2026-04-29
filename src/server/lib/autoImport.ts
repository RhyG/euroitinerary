import fs from "node:fs";
import path from "node:path";
import { parseCsv, parseTravelCsv } from "./csv.js";
import {
  createActivity,
  findActivityByNaturalKey,
  isCsvSeen,
  markCsvSeen,
  setActivityCoords,
  setActivityPhotoName,
} from "./repo.js";
import { fetchPhotoName, geocode } from "./places.js";

const CSV_DIR = process.env.CSV_DIR ?? "./data";
const TRIP_YEAR = parseInt(process.env.TRIP_YEAR ?? "2026", 10);

function cityFromFilename(file: string): string {
  const base = path.basename(file, ".csv");
  const match = base.match(/-\s*(.+)$/);
  if (match) return match[1]!.trim();
  return base.trim();
}

export async function autoImportFromDataDir(): Promise<void> {
  if (!fs.existsSync(CSV_DIR)) return;
  const files = fs
    .readdirSync(CSV_DIR)
    .filter((f) => f.toLowerCase().endsWith(".csv"));
  if (files.length === 0) return;

  let inserted = 0;
  let skipped = 0;
  let suppressed = 0;
  const newIds: { id: string; query: string; city: string }[] = [];

  for (const file of files) {
    const fullPath = path.join(CSV_DIR, file);
    const isTravel = file.toLowerCase() === "travel.csv";
    const { activities, warnings } = isTravel
      ? parseTravelCsv(fullPath, TRIP_YEAR)
      : parseCsv(fullPath, cityFromFilename(file), TRIP_YEAR);
    for (const w of warnings) {
      console.warn(`[seed:${file}] ${w}`);
    }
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
      if (!isTravel) {
        newIds.push({
          id: created.id,
          query: created.locationLabel ?? created.name,
          city: created.location,
        });
      }
    }
  }

  console.log(
    `[seed] ${inserted} new activities inserted, ${skipped} already present, ${suppressed} previously deleted (skipped)`,
  );

  if (newIds.length === 0 || !process.env.GOOGLE_PLACES_KEY) return;
  console.log(`[seed] geocoding ${newIds.length} new activities...`);
  for (const item of newIds) {
    try {
      const result = await geocode(item.query, item.city);
      if (!result) continue;
      setActivityCoords(item.id, result.lat, result.lon, result.placeId);
      if (result.placeId) {
        const photoName = await fetchPhotoName(result.placeId);
        if (photoName) setActivityPhotoName(item.id, photoName);
      }
    } catch {
      // silent skip
    }
  }
  console.log("[seed] geocoding + photos done");
}
