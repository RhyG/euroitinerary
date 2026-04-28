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
  Historical: { emoji: "🏛️", color: "text-amber-300", bg: "bg-amber-500/10", ring: "ring-amber-500/30" },
  Museum: { emoji: "🖼️", color: "text-violet-300", bg: "bg-violet-500/10", ring: "ring-violet-500/30" },
  Food: { emoji: "🍝", color: "text-rose-300", bg: "bg-rose-500/10", ring: "ring-rose-500/30" },
  Piazza: { emoji: "⛲", color: "text-emerald-300", bg: "bg-emerald-500/10", ring: "ring-emerald-500/30" },
  Transit: { emoji: "🚆", color: "text-sky-300", bg: "bg-sky-500/10", ring: "ring-sky-500/30" },
  Hotel: { emoji: "🛏️", color: "text-indigo-300", bg: "bg-indigo-500/10", ring: "ring-indigo-500/30" },
  Other: { emoji: "📍", color: "text-slate-300", bg: "bg-slate-500/10", ring: "ring-slate-500/30" },
};

export function normalizeCategory(raw: string | null | undefined): Category {
  if (!raw) return "Other";
  const trimmed = raw.trim();
  const match = CATEGORIES.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  return match ?? "Other";
}

const TimeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const DateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const activityCreateSchema = z.object({
  date: z.string().regex(DateRegex),
  location: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(CATEGORIES).default("Other"),
  locationLabel: z.string().nullish(),
  openingHours: z.string().nullish(),
  bestVisitTime: z.string().nullish(),
  bookingTime: z.string().regex(TimeRegex).nullish(),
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
  bestVisitTime: string | null;
  bookingTime: string | null;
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
