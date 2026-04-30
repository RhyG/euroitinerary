import { format, parseISO } from "date-fns";

export function todayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDayLong(iso: string): string {
  return format(parseISO(iso), "EEEE d MMMM");
}

export function formatDayShort(iso: string): string {
  return format(parseISO(iso), "EEE d");
}

export function formatDayPill(iso: string): { weekday: string; day: string } {
  const d = parseISO(iso);
  return { weekday: format(d, "EEE"), day: format(d, "d") };
}

export function formatDayMedium(iso: string): string {
  return format(parseISO(iso), "EEE d MMM");
}

export function formatDuration(
  depDate: string,
  depTime: string | null,
  arrDate: string | null,
  arrTime: string | null,
): string | null {
  if (!depTime || !arrTime) return null;
  const start = parseISO(`${depDate}T${depTime}`);
  const arrIso = arrDate ?? depDate;
  const end = parseISO(`${arrIso}T${arrTime}`);
  let mins = Math.round((end.getTime() - start.getTime()) / 60000);
  if (mins < 0) mins += 24 * 60; // assume same-day next day if arrival before departure
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

