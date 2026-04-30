import { nanoid } from "nanoid";
import { db } from "./db.js";
import type {
  Accommodation,
  AccommodationUpsert,
  Activity,
  ActivityCreate,
  ActivityUpdate,
  Day,
  ViaStop,
} from "../../shared/types.js";

interface ActivityRow {
  id: string;
  day_id: string;
  name: string;
  category: string;
  location_label: string | null;
  lat: number | null;
  lon: number | null;
  place_id: string | null;
  photo_name: string | null;
  opening_hours: string | null;
  booking_time: string | null;
  arrival_time: string | null;
  arrival_date: string | null;
  booking_ref: string | null;
  transport_type: string | null;
  start_location: string | null;
  end_location: string | null;
  flight_number: string | null;
  provider: string | null;
  via: string | null;
  requires_ticket: number;
  ticket_purchased: number;
  link: string | null;
  notes: string | null;
  completed: number;
  position: number;
  date: string;
  location: string;
}

function parseVia(json: string | null): ViaStop[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is ViaStop => v && typeof v.location === "string");
  } catch {
    return [];
  }
}

function serializeVia(via: ViaStop[] | null | undefined): string | null {
  if (!via || via.length === 0) return null;
  return JSON.stringify(via);
}

interface DayRow {
  id: string;
  date: string;
  location: string;
  position: number;
}

function rowToActivity(row: ActivityRow): Activity {
  return {
    id: row.id,
    dayId: row.day_id,
    date: row.date,
    location: row.location,
    name: row.name,
    category: row.category as Activity["category"],
    locationLabel: row.location_label,
    lat: row.lat,
    lon: row.lon,
    placeId: row.place_id,
    photoName: row.photo_name,
    openingHours: row.opening_hours,
    bookingTime: row.booking_time,
    arrivalTime: row.arrival_time,
    arrivalDate: row.arrival_date,
    bookingRef: row.booking_ref,
    transportType: row.transport_type,
    startLocation: row.start_location,
    endLocation: row.end_location,
    flightNumber: row.flight_number,
    provider: row.provider,
    via: parseVia(row.via),
    requiresTicket: !!row.requires_ticket,
    ticketPurchased: !!row.ticket_purchased,
    link: row.link,
    notes: row.notes,
    completed: !!row.completed,
    position: row.position,
  };
}

function ensureDay(date: string, location: string): DayRow {
  const existing = db
    .prepare<[string], DayRow>("SELECT * FROM day WHERE date = ?")
    .get(date);
  if (existing) return existing;
  const id = nanoid(10);
  const maxPos = (
    db.prepare("SELECT COALESCE(MAX(position), -1) AS p FROM day").get() as {
      p: number;
    }
  ).p;
  db.prepare(
    "INSERT INTO day (id, date, location, position) VALUES (?, ?, ?, ?)",
  ).run(id, date, location, maxPos + 1);
  return { id, date, location, position: maxPos + 1 };
}

export function getAllDays(): Day[] {
  const days = db
    .prepare<[], DayRow>("SELECT * FROM day ORDER BY date ASC")
    .all();
  const activities = db
    .prepare<[], ActivityRow>(
      `SELECT a.*, d.date AS date, d.location AS location
       FROM activity a JOIN day d ON d.id = a.day_id
       ORDER BY a.position ASC`,
    )
    .all();
  const byDay = new Map<string, Activity[]>();
  for (const row of activities) {
    const list = byDay.get(row.day_id) ?? [];
    list.push(rowToActivity(row));
    byDay.set(row.day_id, list);
  }
  return days.map((d) => ({
    id: d.id,
    date: d.date,
    location: d.location,
    position: d.position,
    activities: byDay.get(d.id) ?? [],
  }));
}

export function getDayByDate(date: string): Day | null {
  const day = db
    .prepare<[string], DayRow>("SELECT * FROM day WHERE date = ?")
    .get(date);
  if (!day) return null;
  const activities = db
    .prepare<[string], ActivityRow>(
      `SELECT a.*, d.date AS date, d.location AS location
       FROM activity a JOIN day d ON d.id = a.day_id
       WHERE a.day_id = ?
       ORDER BY a.position ASC`,
    )
    .all(day.id);
  return {
    id: day.id,
    date: day.date,
    location: day.location,
    position: day.position,
    activities: activities.map(rowToActivity),
  };
}

export function getActivity(id: string): Activity | null {
  const row = db
    .prepare<[string], ActivityRow>(
      `SELECT a.*, d.date AS date, d.location AS location
       FROM activity a JOIN day d ON d.id = a.day_id
       WHERE a.id = ?`,
    )
    .get(id);
  return row ? rowToActivity(row) : null;
}

export function createActivity(input: ActivityCreate): Activity {
  const day = ensureDay(input.date, input.location);
  const id = nanoid(10);
  const maxPos = (
    db
      .prepare(
        "SELECT COALESCE(MAX(position), -1) AS p FROM activity WHERE day_id = ?",
      )
      .get(day.id) as { p: number }
  ).p;

  db.prepare(
    `INSERT INTO activity
      (id, day_id, name, category, location_label, place_id, opening_hours,
       booking_time, arrival_time, arrival_date, booking_ref, transport_type, start_location, end_location, flight_number, provider, via, requires_ticket, ticket_purchased, link, notes, completed, position)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    id,
    day.id,
    input.name,
    input.category,
    input.locationLabel ?? input.name,
    input.placeId ?? null,
    input.openingHours ?? null,
    input.bookingTime ?? null,
    input.arrivalTime ?? null,
    input.arrivalDate ?? null,
    input.bookingRef ?? null,
    input.transportType ?? null,
    input.startLocation ?? null,
    input.endLocation ?? null,
    input.flightNumber ?? null,
    input.provider ?? null,
    serializeVia(input.via ?? null),
    input.requiresTicket ? 1 : 0,
    input.ticketPurchased ? 1 : 0,
    input.link || null,
    input.notes ?? null,
    maxPos + 1,
  );
  return getActivity(id)!;
}

export function updateActivity(
  id: string,
  patch: ActivityUpdate,
): Activity | null {
  const current = getActivity(id);
  if (!current) return null;

  let dayId: string | undefined;
  if (patch.date || patch.location) {
    const date = patch.date ?? current.date;
    const location = patch.location ?? current.location;
    dayId = ensureDay(date, location).id;
  }

  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  const map: Record<string, [string, unknown]> = {
    name: ["name", patch.name],
    category: ["category", patch.category],
    locationLabel: ["location_label", patch.locationLabel],
    placeId: ["place_id", patch.placeId],
    openingHours: ["opening_hours", patch.openingHours],
    bookingTime: ["booking_time", patch.bookingTime],
    arrivalTime: ["arrival_time", patch.arrivalTime],
    arrivalDate: ["arrival_date", patch.arrivalDate],
    bookingRef: ["booking_ref", patch.bookingRef],
    transportType: ["transport_type", patch.transportType],
    startLocation: ["start_location", patch.startLocation],
    endLocation: ["end_location", patch.endLocation],
    flightNumber: ["flight_number", patch.flightNumber],
    provider: ["provider", patch.provider],
    via: ["via", patch.via === undefined ? undefined : serializeVia(patch.via)],
    requiresTicket: [
      "requires_ticket",
      patch.requiresTicket === undefined
        ? undefined
        : patch.requiresTicket
          ? 1
          : 0,
    ],
    ticketPurchased: [
      "ticket_purchased",
      patch.ticketPurchased === undefined
        ? undefined
        : patch.ticketPurchased
          ? 1
          : 0,
    ],
    link: ["link", patch.link === "" ? null : patch.link],
    notes: ["notes", patch.notes],
    completed: [
      "completed",
      patch.completed === undefined ? undefined : patch.completed ? 1 : 0,
    ],
  };
  for (const [, [col, val]] of Object.entries(map)) {
    if (val !== undefined) {
      sets.push(`${col} = ?`);
      params.push(val as string | number | null);
    }
  }
  if (dayId) {
    sets.push("day_id = ?");
    params.push(dayId);
  }
  if (sets.length > 0) {
    params.push(id);
    db.prepare(`UPDATE activity SET ${sets.join(", ")} WHERE id = ?`).run(
      ...params,
    );
  }
  return getActivity(id);
}

export function deleteActivity(id: string): boolean {
  const result = db.prepare("DELETE FROM activity WHERE id = ?").run(id);
  return result.changes > 0;
}

export function setDayLocation(date: string, location: string): boolean {
  const result = db
    .prepare("UPDATE day SET location = ? WHERE date = ?")
    .run(location, date);
  return result.changes > 0;
}

export function reorderDay(date: string, ids: string[]): void {
  const day = db
    .prepare<[string], DayRow>("SELECT * FROM day WHERE date = ?")
    .get(date);
  if (!day) return;
  const tx = db.transaction((orderedIds: string[]) => {
    const stmt = db.prepare(
      "UPDATE activity SET position = ? WHERE id = ? AND day_id = ?",
    );
    orderedIds.forEach((id, idx) => stmt.run(idx, id, day.id));
  });
  tx(ids);
}

export function setActivityCoords(
  id: string,
  lat: number,
  lon: number,
  placeId: string | null,
): void {
  db.prepare(
    "UPDATE activity SET lat = ?, lon = ?, place_id = ? WHERE id = ?",
  ).run(lat, lon, placeId, id);
}

export function setActivityPhotoName(id: string, photoName: string | null): void {
  db.prepare("UPDATE activity SET photo_name = ? WHERE id = ?").run(
    photoName,
    id,
  );
}

export function getActivitiesNeedingPhoto(): Array<{
  id: string;
  placeId: string;
}> {
  return db
    .prepare<[], { id: string; place_id: string }>(
      "SELECT id, place_id FROM activity WHERE place_id IS NOT NULL AND photo_name IS NULL",
    )
    .all()
    .map((r) => ({ id: r.id, placeId: r.place_id }));
}

interface AccommodationRow {
  location: string;
  name: string;
  address: string | null;
  lat: number | null;
  lon: number | null;
  place_id: string | null;
  link: string | null;
  notes: string | null;
}

function rowToAccommodation(row: AccommodationRow): Accommodation {
  return {
    location: row.location,
    name: row.name,
    address: row.address,
    lat: row.lat,
    lon: row.lon,
    placeId: row.place_id,
    link: row.link,
    notes: row.notes,
  };
}

export function getAllAccommodations(): Accommodation[] {
  return db
    .prepare<[], AccommodationRow>("SELECT * FROM accommodation")
    .all()
    .map(rowToAccommodation);
}

export function getAccommodation(location: string): Accommodation | null {
  const row = db
    .prepare<[string], AccommodationRow>(
      "SELECT * FROM accommodation WHERE location = ?",
    )
    .get(location);
  return row ? rowToAccommodation(row) : null;
}

export function upsertAccommodation(
  location: string,
  input: AccommodationUpsert,
): Accommodation {
  const existing = getAccommodation(location);
  const placeIdChanged =
    !existing || (input.placeId ?? null) !== existing.placeId;
  const addressChanged =
    !existing || (input.address ?? null) !== existing.address;
  const nameChanged = !existing || input.name !== existing.name;
  const shouldClearCoords = placeIdChanged || addressChanged || nameChanged;

  db.prepare(
    `INSERT INTO accommodation (location, name, address, place_id, link, notes, lat, lon)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(location) DO UPDATE SET
       name = excluded.name,
       address = excluded.address,
       place_id = excluded.place_id,
       link = excluded.link,
       notes = excluded.notes
       ${shouldClearCoords ? ", lat = NULL, lon = NULL" : ""}`,
  ).run(
    location,
    input.name,
    input.address ?? null,
    input.placeId ?? null,
    input.link || null,
    input.notes ?? null,
    existing && !shouldClearCoords ? existing.lat : null,
    existing && !shouldClearCoords ? existing.lon : null,
  );
  return getAccommodation(location)!;
}

export function setAccommodationCoords(
  location: string,
  lat: number,
  lon: number,
  placeId: string | null,
): void {
  db.prepare(
    "UPDATE accommodation SET lat = ?, lon = ?, place_id = COALESCE(?, place_id) WHERE location = ?",
  ).run(lat, lon, placeId, location);
}

export function deleteAccommodation(location: string): boolean {
  const result = db
    .prepare("DELETE FROM accommodation WHERE location = ?")
    .run(location);
  return result.changes > 0;
}

export function isCsvSeen(date: string, name: string): boolean {
  const row = db
    .prepare<[string, string], { c: number }>(
      "SELECT COUNT(*) AS c FROM csv_seen WHERE date = ? AND name = ?",
    )
    .get(date, name);
  return (row?.c ?? 0) > 0;
}

export function markCsvSeen(date: string, name: string): void {
  db.prepare(
    "INSERT OR IGNORE INTO csv_seen (date, name) VALUES (?, ?)",
  ).run(date, name);
}

export function findActivityByNaturalKey(
  date: string,
  name: string,
): Activity | null {
  const day = db
    .prepare<[string], DayRow>("SELECT * FROM day WHERE date = ?")
    .get(date);
  if (!day) return null;
  const row = db
    .prepare<[string, string], ActivityRow>(
      `SELECT a.*, d.date AS date, d.location AS location
       FROM activity a JOIN day d ON d.id = a.day_id
       WHERE a.day_id = ? AND a.name = ?`,
    )
    .get(day.id, name);
  return row ? rowToActivity(row) : null;
}

export function findTravelByEndpoints(
  date: string,
  startLocation: string,
  endLocation: string,
): Activity | null {
  const day = db
    .prepare<[string], DayRow>("SELECT * FROM day WHERE date = ?")
    .get(date);
  if (!day) return null;
  const row = db
    .prepare<[string, string, string], ActivityRow>(
      `SELECT a.*, d.date AS date, d.location AS location
       FROM activity a JOIN day d ON d.id = a.day_id
       WHERE a.day_id = ? AND a.category = 'Transit'
         AND a.start_location = ? AND a.end_location = ?`,
    )
    .get(day.id, startLocation, endLocation);
  return row ? rowToActivity(row) : null;
}
