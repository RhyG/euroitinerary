import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const CACHE_ROOT = path.join(
  path.dirname(process.env.DATABASE_PATH ?? "./data/app.db"),
  "cache",
);
const PHOTO_CACHE = path.join(CACHE_ROOT, "photos");
fs.mkdirSync(PHOTO_CACHE, { recursive: true });

const PLACES_BASE = "https://places.googleapis.com/v1";

function placesKey(): string | null {
  return process.env.GOOGLE_PLACES_KEY ?? null;
}

export interface GeocodeResult {
  lat: number;
  lon: number;
  placeId: string | null;
}

export async function geocode(
  query: string,
  cityHint: string | null,
): Promise<GeocodeResult | null> {
  const key = placesKey();
  if (!key) return null;
  const fullQuery = cityHint ? `${query}, ${cityHint}` : query;
  const res = await fetch(`${PLACES_BASE}/places:searchText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.id,places.location",
    },
    body: JSON.stringify({ textQuery: fullQuery, maxResultCount: 1 }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    places?: Array<{ id?: string; location?: { latitude: number; longitude: number } }>;
  };
  const place = data.places?.[0];
  if (!place?.location) return null;
  return {
    lat: place.location.latitude,
    lon: place.location.longitude,
    placeId: place.id ?? null,
  };
}

export async function fetchPhotoName(placeId: string): Promise<string | null> {
  const key = placesKey();
  if (!key) return null;
  const res = await fetch(`${PLACES_BASE}/places/${encodeURIComponent(placeId)}`, {
    headers: {
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "photos.name",
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.warn(
      `[places] details ${res.status}: ${body.slice(0, 200)} (placeId=${placeId})`,
    );
    return null;
  }
  const data = (await res.json()) as { photos?: Array<{ name?: string }> };
  return data.photos?.[0]?.name ?? null;
}

export interface PlaceDetailsResult {
  lat: number;
  lon: number;
  photoName: string | null;
}

export async function fetchPlaceDetails(
  placeId: string,
): Promise<PlaceDetailsResult | null> {
  const key = placesKey();
  if (!key) return null;
  const res = await fetch(`${PLACES_BASE}/places/${encodeURIComponent(placeId)}`, {
    headers: {
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "location,photos.name",
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.warn(
      `[places] details ${res.status}: ${body.slice(0, 200)} (placeId=${placeId})`,
    );
    return null;
  }
  const data = (await res.json()) as {
    location?: { latitude: number; longitude: number };
    photos?: Array<{ name?: string }>;
  };
  if (!data.location) return null;
  return {
    lat: data.location.latitude,
    lon: data.location.longitude,
    photoName: data.photos?.[0]?.name ?? null,
  };
}

export interface PlaceSuggestion {
  placeId: string;
  primaryText: string;
  secondaryText: string;
}

export async function autocomplete(
  query: string,
  cityHint: string | null,
): Promise<PlaceSuggestion[]> {
  const key = placesKey();
  if (!key) return [];
  const input = cityHint ? `${query}, ${cityHint}` : query;
  const res = await fetch(`${PLACES_BASE}/places:autocomplete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
    },
    body: JSON.stringify({ input }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.warn(
      `[places] autocomplete ${res.status}: ${body.slice(0, 200)} (q=${query})`,
    );
    return [];
  }
  const data = (await res.json()) as {
    suggestions?: Array<{
      placePrediction?: {
        placeId?: string;
        structuredFormat?: {
          mainText?: { text?: string };
          secondaryText?: { text?: string };
        };
      };
    }>;
  };
  const out: PlaceSuggestion[] = [];
  for (const s of data.suggestions ?? []) {
    const p = s.placePrediction;
    if (!p?.placeId) continue;
    out.push({
      placeId: p.placeId,
      primaryText: p.structuredFormat?.mainText?.text ?? "",
      secondaryText: p.structuredFormat?.secondaryText?.text ?? "",
    });
  }
  return out;
}

interface PhotoOptions {
  photoName: string;
  maxWidthPx: number;
  maxHeightPx: number;
}

export async function fetchPhotoBytes(
  opts: PhotoOptions,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  const key = placesKey();
  if (!key) return null;

  const cacheKey = crypto
    .createHash("sha1")
    .update(`${opts.photoName}|${opts.maxWidthPx}x${opts.maxHeightPx}`)
    .digest("hex");
  const cachePath = path.join(PHOTO_CACHE, `${cacheKey}.jpg`);
  if (fs.existsSync(cachePath)) {
    return { bytes: fs.readFileSync(cachePath), contentType: "image/jpeg" };
  }

  const params = new URLSearchParams({
    key,
    maxWidthPx: String(opts.maxWidthPx),
    maxHeightPx: String(opts.maxHeightPx),
  });
  const url = `${PLACES_BASE}/${opts.photoName}/media?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.warn(
      `[places] photo ${res.status}: ${body.slice(0, 200)} (photoName=${opts.photoName})`,
    );
    return null;
  }
  const ct = res.headers.get("content-type") ?? "image/jpeg";
  const bytes = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(cachePath, bytes);
  return { bytes, contentType: ct };
}
