import Database, { type Database as DbType } from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

const dbPath = process.env.DATABASE_PATH ?? "./data/app.db";
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db: DbType = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS day (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL UNIQUE,
    location TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS accommodation (
    location TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    address TEXT,
    lat REAL,
    lon REAL,
    place_id TEXT,
    link TEXT,
    notes TEXT
  );

  CREATE TABLE IF NOT EXISTS activity (
    id TEXT PRIMARY KEY,
    day_id TEXT NOT NULL REFERENCES day(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Other',
    location_label TEXT,
    lat REAL,
    lon REAL,
    place_id TEXT,
    opening_hours TEXT,
    booking_time TEXT,
    requires_ticket INTEGER NOT NULL DEFAULT 0,
    ticket_purchased INTEGER NOT NULL DEFAULT 0,
    link TEXT,
    notes TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_activity_day ON activity(day_id);
  CREATE UNIQUE INDEX IF NOT EXISTS uniq_activity_natural ON activity(day_id, name);

  CREATE TABLE IF NOT EXISTS csv_seen (
    date TEXT NOT NULL,
    name TEXT NOT NULL,
    PRIMARY KEY (date, name)
  );
`);

const cols = db
  .prepare<[], { name: string }>("PRAGMA table_info(activity)")
  .all()
  .map((c) => c.name);
if (!cols.includes("photo_name")) {
  db.exec("ALTER TABLE activity ADD COLUMN photo_name TEXT");
}
if (!cols.includes("arrival_time")) {
  db.exec("ALTER TABLE activity ADD COLUMN arrival_time TEXT");
}
if (!cols.includes("booking_ref")) {
  db.exec("ALTER TABLE activity ADD COLUMN booking_ref TEXT");
}
if (!cols.includes("transport_type")) {
  db.exec("ALTER TABLE activity ADD COLUMN transport_type TEXT");
}
if (!cols.includes("start_location")) {
  db.exec("ALTER TABLE activity ADD COLUMN start_location TEXT");
}
if (!cols.includes("end_location")) {
  db.exec("ALTER TABLE activity ADD COLUMN end_location TEXT");
}
if (!cols.includes("flight_number")) {
  db.exec("ALTER TABLE activity ADD COLUMN flight_number TEXT");
}
if (!cols.includes("provider")) {
  db.exec("ALTER TABLE activity ADD COLUMN provider TEXT");
}
if (!cols.includes("arrival_date")) {
  db.exec("ALTER TABLE activity ADD COLUMN arrival_date TEXT");
}
if (!cols.includes("via")) {
  db.exec("ALTER TABLE activity ADD COLUMN via TEXT");
}
if (cols.includes("best_visit_time")) {
  db.exec("ALTER TABLE activity DROP COLUMN best_visit_time");
}
