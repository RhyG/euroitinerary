import fs from "node:fs";
import { parse } from "csv-parse/sync";
import { normalizeCategory } from "../../shared/types.js";
import type { ActivityCreate } from "../../shared/types.js";

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function parseDayLabel(label: string, year: number): string | null {
  const cleaned = label.trim();
  if (!cleaned) return null;
  const match = cleaned.match(/^[A-Za-z]+\s+(\d{1,2})\s+([A-Za-z]+)/);
  if (!match) return null;
  const [, dayStr, monthStr] = match;
  const month = MONTHS[monthStr!.slice(0, 3).toLowerCase()];
  const day = parseInt(dayStr!, 10);
  if (!month || !day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function extractBookingTime(text: string | null | undefined): string | null {
  if (!text) return null;
  const normalized = text.replace(/’/g, "'");
  const re = /(?:booked\s+for|ticket\s+for|ticket\s+booked\s+for)\s*([0-2]?\d)[:.]?([0-5]\d)?/i;
  const match = normalized.match(re);
  if (!match) {
    const bare = normalized.match(/^([0-2]?\d):([0-5]\d)$/);
    if (bare) {
      return `${bare[1]!.padStart(2, "0")}:${bare[2]}`;
    }
    return null;
  }
  const hour = parseInt(match[1]!, 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function asBool(v: string | undefined): boolean {
  if (!v) return false;
  return v.trim().toLowerCase() === "true";
}

function strOrNull(v: string | undefined): string | null {
  if (!v) return null;
  const t = v.trim();
  return t.length === 0 ? null : t;
}

interface CsvRow {
  Day?: string;
  "Attraction/Activity"?: string;
  Category?: string;
  Location?: string;
  "Opening Hours"?: string;
  "Best Visit Time"?: string;
  "Requires Ticket"?: string;
  "Ticket Purchased"?: string;
  Link?: string;
  Notes?: string;
}

export interface CsvParseResult {
  activities: ActivityCreate[];
  warnings: string[];
}

interface TravelRow {
  "Starting location"?: string;
  "Final destination"?: string;
  Type?: string;
  Details?: string;
  "Departure time"?: string;
  "Arrival time"?: string;
  Status?: string;
  Notes?: string;
}

function parseDateTimeLabel(
  label: string,
  year: number,
): { date: string; time: string } | null {
  const m = label.trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s*-\s*(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const day = parseInt(m[1]!, 10);
  const month = MONTHS[m[2]!.slice(0, 3).toLowerCase()];
  if (!month || !day) return null;
  const hour = parseInt(m[3]!, 10);
  const minute = parseInt(m[4]!, 10);
  if (hour > 23 || minute > 59) return null;
  return {
    date: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

export function parseTravelCsv(
  filePath: string,
  year: number,
): CsvParseResult {
  const text = fs.readFileSync(filePath, "utf8");
  const rows = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as TravelRow[];

  const activities: ActivityCreate[] = [];
  const warnings: string[] = [];

  for (const row of rows) {
    const from = strOrNull(row["Starting location"]);
    const to = strOrNull(row["Final destination"]);
    const departure = strOrNull(row["Departure time"]);
    const arrival = strOrNull(row["Arrival time"]);
    if (!from || !to || !departure) {
      warnings.push(
        `Skipping incomplete travel row: ${from ?? "?"} → ${to ?? "?"}`,
      );
      continue;
    }
    const dep = parseDateTimeLabel(departure, year);
    if (!dep) {
      warnings.push(`Could not parse departure: "${departure}"`);
      continue;
    }
    const arr = arrival ? parseDateTimeLabel(arrival, year) : null;
    activities.push({
      date: dep.date,
      location: from,
      name: `${from} → ${to}`,
      category: "Transit",
      locationLabel: null,
      openingHours: null,
      bookingTime: dep.time,
      arrivalTime: arr?.time ?? null,
      bookingRef: null,
      transportType: strOrNull(row.Type),
      startLocation: from,
      endLocation: to,
      requiresTicket: false,
      ticketPurchased: false,
      notes: null,
    });
  }

  return { activities, warnings };
}

export function parseCsv(
  filePath: string,
  city: string,
  year: number,
): CsvParseResult {
  const text = fs.readFileSync(filePath, "utf8");
  const rows = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as CsvRow[];

  const activities: ActivityCreate[] = [];
  const warnings: string[] = [];
  let currentDate: string | null = null;

  for (const row of rows) {
    const dayLabel = strOrNull(row.Day);
    if (dayLabel) {
      const parsed = parseDayLabel(dayLabel, year);
      if (parsed) {
        currentDate = parsed;
      } else {
        warnings.push(`Could not parse day label: "${dayLabel}"`);
      }
    }
    const name = strOrNull(row["Attraction/Activity"]);
    if (!name) continue;
    if (!currentDate) {
      warnings.push(`Activity "${name}" before any day; skipped`);
      continue;
    }
    const bestVisit = strOrNull(row["Best Visit Time"]);
    const opening = strOrNull(row["Opening Hours"]);
    const bookingTime =
      extractBookingTime(bestVisit) ?? extractBookingTime(opening);

    activities.push({
      date: currentDate,
      location: city,
      name,
      category: normalizeCategory(row.Category),
      locationLabel: strOrNull(row.Location) ?? name,
      openingHours: opening,
      bookingTime,
      requiresTicket: asBool(row["Requires Ticket"]),
      ticketPurchased: asBool(row["Ticket Purchased"]),
      link: (strOrNull(row.Link) as string | null | undefined) ?? undefined,
      notes: strOrNull(row.Notes),
    });
  }

  return { activities, warnings };
}
