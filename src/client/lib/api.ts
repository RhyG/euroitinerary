import type {
  Accommodation,
  AccommodationUpsert,
  Activity,
  ActivityCreate,
  ActivityUpdate,
  Day,
  PlaceSuggestion,
} from "@shared/types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401) {
    throw new ApiError("Unauthorized", 401);
  }
  if (!res.ok) {
    let detail = "";
    try {
      detail = JSON.stringify(await res.json());
    } catch {
      detail = res.statusText;
    }
    throw new ApiError(detail, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export const api = {
  session: () => request<{ authenticated: boolean }>("/api/session"),
  login: (password: string) =>
    request<{ ok: true }>("/api/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  logout: () => request<{ ok: true }>("/api/logout", { method: "POST" }),
  days: () => request<Day[]>("/api/days"),
  day: (date: string) => request<Day>(`/api/days/${date}`),
  updateDay: (date: string, patch: { location: string }) =>
    request<{ ok: true }>(`/api/days/${date}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  createActivity: (input: ActivityCreate) =>
    request<Activity>("/api/activities", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateActivity: (id: string, patch: ActivityUpdate) =>
    request<Activity>(`/api/activities/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteActivity: (id: string) =>
    request<{ ok: true }>(`/api/activities/${id}`, { method: "DELETE" }),
  reorder: (date: string, ids: string[]) =>
    request<{ ok: true }>("/api/activities/reorder", {
      method: "POST",
      body: JSON.stringify({ date, ids }),
    }),
  placesAutocomplete: (q: string, city: string) =>
    request<{ suggestions: PlaceSuggestion[] }>(
      `/api/places/autocomplete?q=${encodeURIComponent(q)}&city=${encodeURIComponent(city)}`,
    ),
  accommodations: () => request<Accommodation[]>("/api/accommodations"),
  upsertAccommodation: (location: string, input: AccommodationUpsert) =>
    request<Accommodation>(
      `/api/accommodations/${encodeURIComponent(location)}`,
      { method: "PUT", body: JSON.stringify(input) },
    ),
  deleteAccommodation: (location: string) =>
    request<{ ok: true }>(
      `/api/accommodations/${encodeURIComponent(location)}`,
      { method: "DELETE" },
    ),
};

export function photoUrl(activityId: string, w = 800, h = 400): string {
  return `/api/photo/${activityId}.jpg?w=${w}&h=${h}`;
}

export function appleMapsUrl(query: string, lat?: number | null, lon?: number | null): string {
  if (lat != null && lon != null) {
    return `https://maps.apple.com/?ll=${lat},${lon}&q=${encodeURIComponent(query)}`;
  }
  return `https://maps.apple.com/?q=${encodeURIComponent(query)}`;
}
