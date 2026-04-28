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

