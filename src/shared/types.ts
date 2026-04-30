import { z } from "zod";

export const CATEGORIES = [
  "Historical",
  "Museum",
  "Food",
  "Piazza",
  "Transit",
  "Hotel",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_META: Record<
  Category,
  { emoji: string; color: string; bg: string; ring: string }
> = {
  Historical: { emoji: "🏛️", color: "text-amber-700", bg: "bg-amber-50", ring: "ring-amber-200" },
  Museum: { emoji: "🖼️", color: "text-violet-700", bg: "bg-violet-50", ring: "ring-violet-200" },
  Food: { emoji: "🍝", color: "text-rose-700", bg: "bg-rose-50", ring: "ring-rose-200" },
  Piazza: { emoji: "⛲", color: "text-emerald-700", bg: "bg-emerald-50", ring: "ring-emerald-200" },
  Transit: { emoji: "🚆", color: "text-sky-700", bg: "bg-sky-50", ring: "ring-sky-200" },
  Hotel: { emoji: "🛏️", color: "text-indigo-700", bg: "bg-indigo-50", ring: "ring-indigo-200" },
  Other: { emoji: "📍", color: "text-stone-700", bg: "bg-stone-50", ring: "ring-stone-200" },
};

export function normalizeCategory(raw: string | null | undefined): Category {
  if (!raw) return "Other";
  const trimmed = raw.trim();
  const match = CATEGORIES.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  return match ?? "Other";
}

export const TRANSPORT_TYPES = ["Flight", "Train", "Ferry", "Bus", "Car"] as const;

export function transportEmoji(type: string | null | undefined): string {
  switch ((type ?? "").toLowerCase()) {
    case "flight": return "✈️";
    case "train": return "🚆";
    case "ferry": return "⛴️";
    case "bus": return "🚌";
    case "car": return "🚗";
    default: return "🚆";
  }
}

export interface ViaStop {
  location: string;
  arrivalTime?: string | null;
  departureTime?: string | null;
  flightNumber?: string | null;
}

export const viaStopSchema = z.object({
  location: z.string().min(1),
  arrivalTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullish(),
  departureTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullish(),
  flightNumber: z.string().nullish(),
});

const TimeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const DateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const activityCreateSchema = z.object({
  date: z.string().regex(DateRegex),
  location: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(CATEGORIES).default("Other"),
  locationLabel: z.string().nullish(),
  placeId: z.string().nullish(),
  openingHours: z.string().nullish(),
  bookingTime: z.string().regex(TimeRegex).nullish(),
  arrivalTime: z.string().regex(TimeRegex).nullish(),
  arrivalDate: z.string().regex(DateRegex).nullish(),
  bookingRef: z.string().nullish(),
  transportType: z.string().nullish(),
  startLocation: z.string().nullish(),
  endLocation: z.string().nullish(),
  flightNumber: z.string().nullish(),
  provider: z.string().nullish(),
  via: z.array(viaStopSchema).nullish(),
  requiresTicket: z.boolean().default(false),
  ticketPurchased: z.boolean().default(false),
  link: z.string().url().nullish().or(z.literal("")),
  notes: z.string().nullish(),
});

export type ActivityCreate = z.infer<typeof activityCreateSchema>;

export const activityUpdateSchema = activityCreateSchema.partial().extend({
  completed: z.boolean().optional(),
});

export type ActivityUpdate = z.infer<typeof activityUpdateSchema>;

export interface PlaceSuggestion {
  placeId: string;
  primaryText: string;
  secondaryText: string;
}

export const reorderSchema = z.object({
  date: z.string().regex(DateRegex),
  ids: z.array(z.string().min(1)),
});

export type ReorderPayload = z.infer<typeof reorderSchema>;

export interface Activity {
  id: string;
  dayId: string;
  date: string;
  location: string;
  name: string;
  category: Category;
  locationLabel: string | null;
  lat: number | null;
  lon: number | null;
  placeId: string | null;
  photoName: string | null;
  openingHours: string | null;
  bookingTime: string | null;
  arrivalTime: string | null;
  arrivalDate: string | null;
  bookingRef: string | null;
  transportType: string | null;
  startLocation: string | null;
  endLocation: string | null;
  flightNumber: string | null;
  provider: string | null;
  via: ViaStop[];
  requiresTicket: boolean;
  ticketPurchased: boolean;
  link: string | null;
  notes: string | null;
  completed: boolean;
  position: number;
}

export interface Day {
  id: string;
  date: string;
  location: string;
  position: number;
  activities: Activity[];
}

export const accommodationUpsertSchema = z.object({
  name: z.string().min(1),
  address: z.string().nullish(),
  placeId: z.string().nullish(),
  link: z.string().url().nullish().or(z.literal("")),
  notes: z.string().nullish(),
});

export type AccommodationUpsert = z.infer<typeof accommodationUpsertSchema>;

export interface Accommodation {
  location: string;
  name: string;
  address: string | null;
  lat: number | null;
  lon: number | null;
  placeId: string | null;
  link: string | null;
  notes: string | null;
}
