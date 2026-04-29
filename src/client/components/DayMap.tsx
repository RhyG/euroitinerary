import { useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Accommodation, Activity } from "@shared/types";
import { appleMapsUrl } from "../lib/api";

interface Props {
  activities: Activity[];
  accommodation?: Accommodation | null;
}

function pinIcon(label: string): L.DivIcon {
  return L.divIcon({
    className: "day-map-pin",
    html: `<div class="dmp">${label}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function homeIcon(): L.DivIcon {
  return L.divIcon({
    className: "day-map-home",
    html: `<div class="dmh">🏠</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function FitBounds({ points }: { points: L.LatLngExpression[] }) {
  const map = useMap();
  if (points.length > 0) {
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }
  return null;
}

export function DayMap({ activities, accommodation }: Props) {
  const pinned = useMemo(
    () =>
      activities
        .map((a, idx) => ({ activity: a, index: idx + 1 }))
        .filter(
          (p): p is { activity: Activity; index: number } =>
            p.activity.lat !== null && p.activity.lon !== null,
        ),
    [activities],
  );

  const home =
    accommodation && accommodation.lat != null && accommodation.lon != null
      ? accommodation
      : null;

  if (pinned.length === 0 && !home) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-center">
        <p className="text-sm text-stone-500">
          No mappable activities yet. Add a location to an activity and it'll
          appear here once geocoded.
        </p>
      </div>
    );
  }

  const points: L.LatLngExpression[] = pinned.map((p) => [
    p.activity.lat!,
    p.activity.lon!,
  ]);
  if (home) points.push([home.lat!, home.lon!]);

  return (
    <MapContainer
      center={points[0]!}
      zoom={13}
      scrollWheelZoom
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds points={points} />
      {pinned.map((p) => (
        <Marker
          key={p.activity.id}
          position={[p.activity.lat!, p.activity.lon!]}
          icon={pinIcon(String(p.index))}
        >
          <Popup>
            <div className="text-sm font-semibold">{p.activity.name}</div>
            {p.activity.bookingTime && (
              <div className="text-xs text-stone-600">
                {p.activity.bookingTime}
              </div>
            )}
            <a
              href={appleMapsUrl(
                p.activity.locationLabel ?? p.activity.name,
                p.activity.lat,
                p.activity.lon,
              )}
              className="mt-1 inline-block text-xs text-accent underline"
            >
              Open in Maps
            </a>
          </Popup>
        </Marker>
      ))}
      {home && (
        <Marker position={[home.lat!, home.lon!]} icon={homeIcon()}>
          <Popup>
            <div className="text-sm font-semibold">{home.name}</div>
            {home.address && (
              <div className="text-xs text-stone-600">{home.address}</div>
            )}
            <a
              href={appleMapsUrl(
                home.address ?? home.name,
                home.lat,
                home.lon,
              )}
              className="mt-1 inline-block text-xs text-accent underline"
            >
              Open in Maps
            </a>
          </Popup>
        </Marker>
      )}
    </MapContainer>
  );
}
