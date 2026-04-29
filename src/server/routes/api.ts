import { Hono } from "hono";
import { z } from "zod";
import {
  accommodationUpsertSchema,
  activityCreateSchema,
  activityUpdateSchema,
  reorderSchema,
} from "../../shared/types.js";
import {
  checkPassword,
  clearSession,
  isAuthenticated,
  issueSession,
  requireAuth,
} from "../lib/auth.js";
import {
  createActivity,
  deleteAccommodation,
  deleteActivity,
  getAccommodation,
  getActivity,
  getAllAccommodations,
  getAllDays,
  getDayByDate,
  reorderDay,
  setAccommodationCoords,
  setActivityCoords,
  setActivityPhotoName,
  setDayLocation,
  updateActivity,
  upsertAccommodation,
} from "../lib/repo.js";
import {
  autocomplete,
  fetchPhotoBytes,
  fetchPhotoName,
  fetchPlaceDetails,
  geocode,
} from "../lib/places.js";

const api = new Hono();

api.post("/login", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z.object({ password: z.string().min(1) }).safeParse(body);
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  if (!checkPassword(parsed.data.password)) {
    return c.json({ error: "invalid" }, 401);
  }
  issueSession(c);
  return c.json({ ok: true });
});

api.post("/logout", (c) => {
  clearSession(c);
  return c.json({ ok: true });
});

api.get("/session", (c) => {
  return c.json({ authenticated: isAuthenticated(c) });
});

api.use("/days/*", requireAuth);
api.use("/activities/*", requireAuth);
api.use("/activities", requireAuth);
api.use("/accommodations", requireAuth);
api.use("/accommodations/*", requireAuth);
api.use("/photo/*", requireAuth);
api.use("/geocode", requireAuth);
api.use("/places/*", requireAuth);

api.get("/days", (c) => c.json(getAllDays()));

api.get("/days/:date", (c) => {
  const day = getDayByDate(c.req.param("date"));
  if (!day) return c.json({ error: "not_found" }, 404);
  return c.json(day);
});

api.patch("/days/:date", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z
    .object({ location: z.string().min(1) })
    .safeParse(body);
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const ok = setDayLocation(c.req.param("date"), parsed.data.location);
  if (!ok) return c.json({ error: "not_found" }, 404);
  return c.json({ ok: true });
});

api.post("/activities", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = activityCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "invalid", issues: parsed.error.issues }, 400);
  }
  const activity = createActivity(parsed.data);
  void backgroundEnrich(
    activity.id,
    activity.locationLabel ?? activity.name,
    activity.location,
    activity.placeId,
  );
  return c.json(activity, 201);
});

api.patch("/activities/:id", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = activityUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "invalid", issues: parsed.error.issues }, 400);
  }
  const updated = updateActivity(c.req.param("id"), parsed.data);
  if (!updated) return c.json({ error: "not_found" }, 404);
  if (
    parsed.data.locationLabel !== undefined ||
    parsed.data.name !== undefined ||
    parsed.data.placeId !== undefined
  ) {
    void backgroundEnrich(
      updated.id,
      updated.locationLabel ?? updated.name,
      updated.location,
      updated.placeId,
    );
  }
  return c.json(updated);
});

api.delete("/activities/:id", (c) => {
  const ok = deleteActivity(c.req.param("id"));
  if (!ok) return c.json({ error: "not_found" }, 404);
  return c.json({ ok: true });
});

api.post("/activities/reorder", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = reorderSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  reorderDay(parsed.data.date, parsed.data.ids);
  return c.json({ ok: true });
});

api.get("/photo/:id{.+\\.jpg}", async (c) => {
  const raw = c.req.param("id") ?? "";
  const id = raw.replace(/\.jpg$/, "");
  const activity = getActivity(id);
  if (!activity || !activity.photoName) {
    return c.json({ error: "no_photo" }, 404);
  }
  const w = parseInt(c.req.query("w") ?? "800", 10);
  const h = parseInt(c.req.query("h") ?? "400", 10);
  const photo = await fetchPhotoBytes({
    photoName: activity.photoName,
    maxWidthPx: Math.min(Math.max(w, 100), 4800),
    maxHeightPx: Math.min(Math.max(h, 100), 4800),
  });
  if (!photo) return c.json({ error: "photo_failed" }, 502);
  return new Response(new Uint8Array(photo.bytes), {
    status: 200,
    headers: {
      "Content-Type": photo.contentType,
      "Cache-Control": "public, max-age=2592000, immutable",
    },
  });
});

api.get("/accommodations", (c) => c.json(getAllAccommodations()));

api.get("/accommodations/:location", (c) => {
  const location = decodeURIComponent(c.req.param("location"));
  const a = getAccommodation(location);
  if (!a) return c.json({ error: "not_found" }, 404);
  return c.json(a);
});

api.put("/accommodations/:location", async (c) => {
  const location = decodeURIComponent(c.req.param("location"));
  const body = await c.req.json().catch(() => ({}));
  const parsed = accommodationUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "invalid", issues: parsed.error.issues }, 400);
  }
  const accommodation = upsertAccommodation(location, parsed.data);
  if (accommodation.lat === null || accommodation.lon === null) {
    void backgroundEnrichAccommodation(
      location,
      accommodation.address ?? accommodation.name,
      accommodation.placeId,
    );
  }
  return c.json(accommodation);
});

api.delete("/accommodations/:location", (c) => {
  const location = decodeURIComponent(c.req.param("location"));
  const ok = deleteAccommodation(location);
  if (!ok) return c.json({ error: "not_found" }, 404);
  return c.json({ ok: true });
});

api.get("/places/autocomplete", async (c) => {
  const q = (c.req.query("q") ?? "").trim();
  const city = c.req.query("city") ?? null;
  if (q.length < 2) return c.json({ suggestions: [] });
  const suggestions = await autocomplete(q, city);
  return c.json({ suggestions });
});

api.post("/geocode", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z
    .object({ id: z.string().min(1) })
    .safeParse(body);
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const activity = getActivity(parsed.data.id);
  if (!activity) return c.json({ error: "not_found" }, 404);
  const result = await geocode(
    activity.locationLabel ?? activity.name,
    activity.location,
  );
  if (!result) return c.json({ error: "not_found" }, 404);
  setActivityCoords(activity.id, result.lat, result.lon, result.placeId);
  let photoName: string | null = null;
  if (result.placeId) {
    photoName = await fetchPhotoName(result.placeId);
    if (photoName) setActivityPhotoName(activity.id, photoName);
  }
  return c.json({ ok: true, ...result, photoName });
});

async function backgroundEnrichAccommodation(
  location: string,
  query: string,
  placeId: string | null,
): Promise<void> {
  try {
    if (placeId) {
      const details = await fetchPlaceDetails(placeId);
      if (!details) return;
      setAccommodationCoords(location, details.lat, details.lon, placeId);
      return;
    }
    const result = await geocode(query, location);
    if (!result) return;
    setAccommodationCoords(location, result.lat, result.lon, result.placeId);
  } catch {
    // silent skip per design
  }
}

async function backgroundEnrich(
  id: string,
  query: string,
  city: string,
  placeId: string | null,
): Promise<void> {
  try {
    if (placeId) {
      const details = await fetchPlaceDetails(placeId);
      if (!details) return;
      setActivityCoords(id, details.lat, details.lon, placeId);
      if (details.photoName) setActivityPhotoName(id, details.photoName);
      return;
    }
    const result = await geocode(query, city);
    if (!result) return;
    setActivityCoords(id, result.lat, result.lon, result.placeId);
    if (result.placeId) {
      const photoName = await fetchPhotoName(result.placeId);
      if (photoName) setActivityPhotoName(id, photoName);
    }
  } catch {
    // silent skip per design
  }
}

export default api;
