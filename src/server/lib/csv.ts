import fs from "node:fs";
import { parse } from "csv-parse/sync";
import { normalizeCategory } from "../../shared/types.js";
import type { ActivityCreate, ViaStop } from "../../shared/types.js";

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

const FLIGHT_CODE = "(?:[A-Z]{2}|[A-Z]\\d|\\d[A-Z])\\s?\\d{1,4}[A-Z]?";
const FLIGHT_LINE_RE = new RegExp(`^Flight\\s+(${FLIGHT_CODE})\\s*$`, "i");
const FLIGHT_BARE_LINE_RE = new RegExp(`^(${FLIGHT_CODE})$`);
const REF_RE = /\bRef\s+([A-Z0-9]{4,})\b/i;

const AIRLINE_PREFIXES: Record<string, string> = {
  EK: "Emirates",
  QF: "Qantas",
  LX: "Swiss",
  LH: "Lufthansa",
  BA: "British Airways",
  AF: "Air France",
  KL: "KLM",
  AZ: "ITA Airways",
  OA: "Olympic Air",
  A3: "Aegean",
  EI: "Aer Lingus",
  TK: "Turkish Airlines",
  EY: "Etihad",
};

function airlineFromFlight(flight: string | null): string | null {
  if (!flight) return null;
  const m = flight.toUpperCase().match(/^([A-Z]{2}|[A-Z]\d|\d[A-Z])/);
  if (!m) return null;
  return AIRLINE_PREFIXES[m[1]!] ?? null;
}

function normalizeFlightCode(code: string): string {
  // "LX1683" → "LX 1683", "A3 349" → "A3 349"
  const m = code.toUpperCase().match(/^([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?(\d{1,4}[A-Z]?)$/);
  if (!m) return code;
  return `${m[1]} ${m[2]}`;
}

function extractRef(text: string): string | null {
  const m = text.match(REF_RE);
  return m ? m[1]!.toUpperCase() : null;
}

interface ParsedTravelDetails {
  bookingRef: string | null;
  flightNumber: string | null;
  provider: string | null;
  via: ViaStop[];
  notes: string | null;
}

export function parseTravelDetails(
  details: string | null,
  notesField: string | null,
  type: string | null,
  from: string,
  to: string,
): ParsedTravelDetails {
  const detailsText = details ?? "";
  const notesText = notesField ?? "";

  const detailsLines = detailsText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const notesLines = notesText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const allLines = [...detailsLines, ...notesLines];

  // Booking ref: prefer "Ref XXX", fall back to a notes line that's just a single A-Z0-9 token.
  let bookingRef = extractRef(detailsText) ?? extractRef(notesText);
  if (!bookingRef) {
    const standalone = notesLines.find((l) => /^[A-Z0-9]{5,}$/.test(l));
    if (standalone) bookingRef = standalone;
  }

  // Legs: lines matching "X > Y [FLIGHT]" — only meaningful for flights.
  const isFlight = type?.toLowerCase() === "flight";
  const via: ViaStop[] = [];
  const legFlights: string[] = [];
  if (isFlight) {
    const legLineRe = new RegExp(
      `^([A-Za-z][A-Za-z\\s]+?)\\s*(?:>|→)\\s*([A-Za-z][A-Za-z\\s]+?)(?:\\s+(${FLIGHT_CODE}))?$`,
    );
    const legs: { from: string; to: string; flight: string | null }[] = [];
    for (const line of detailsLines) {
      const m = line.match(legLineRe);
      if (!m) continue;
      legs.push({
        from: m[1]!.trim(),
        to: m[2]!.trim(),
        flight: m[3] ? normalizeFlightCode(m[3]) : null,
      });
    }
    if (legs.length >= 2) {
      for (let i = 0; i < legs.length - 1; i++) {
        via.push({
          location: legs[i]!.to,
          arrivalTime: null,
          departureTime: null,
          flightNumber: legs[i + 1]!.flight,
        });
      }
    }
    for (const l of legs) {
      if (l.flight) legFlights.push(l.flight);
    }
  }

  // Flight number: prefer the first leg's flight, else "Flight XXX" line, else a bare flight code line.
  let flightNumber: string | null = legFlights[0] ?? null;
  if (!flightNumber && isFlight) {
    for (const line of allLines) {
      const m = line.match(FLIGHT_LINE_RE);
      if (m) {
        flightNumber = normalizeFlightCode(m[1]!);
        break;
      }
      const b = line.match(FLIGHT_BARE_LINE_RE);
      if (b) {
        flightNumber = normalizeFlightCode(b[1]!);
        break;
      }
    }
  }

  const provider = airlineFromFlight(flightNumber);

  // Build cleaned notes: drop lines that we already extracted as structured data.
  const dropLine = (l: string): boolean => {
    if (REF_RE.test(l)) return true;
    if (/^[A-Z0-9]{5,}$/.test(l) && l === bookingRef) return true;
    if (/^Flight$/i.test(l)) return true;
    if (FLIGHT_LINE_RE.test(l)) return true;
    if (isFlight && /^[A-Za-z][A-Za-z\s]+?\s*(?:>|→)\s*[A-Za-z]/.test(l)) return true;
    return false;
  };
  const cleanedDetails = detailsLines.filter((l) => !dropLine(l)).join("\n").trim();
  const cleanedNotes = notesLines.filter((l) => !dropLine(l)).join("\n").trim();
  const notes =
    [cleanedDetails, cleanedNotes].filter((s) => s.length > 0).join("\n").trim() || null;

  // suppress unused warning for from/to (kept for future use)
  void from;
  void to;

  return { bookingRef, flightNumber, provider, via, notes };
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
    const type = strOrNull(row.Type);
    const parsed = parseTravelDetails(
      strOrNull(row.Details),
      strOrNull(row.Notes),
      type,
      from,
      to,
    );
    activities.push({
      date: dep.date,
      location: from,
      name: `${from} → ${to}`,
      category: "Transit",
      locationLabel: null,
      openingHours: null,
      bookingTime: dep.time,
      arrivalTime: arr?.time ?? null,
      arrivalDate: arr?.date ?? null,
      bookingRef: parsed.bookingRef,
      transportType: type,
      startLocation: from,
      endLocation: to,
      flightNumber: parsed.flightNumber,
      provider: parsed.provider,
      via: parsed.via,
      requiresTicket: false,
      ticketPurchased: false,
      notes: parsed.notes,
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
