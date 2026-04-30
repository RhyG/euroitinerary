import { ExternalLink } from "lucide-react";
import type { Activity } from "@shared/types";
import { transportEmoji } from "@shared/types";
import { formatDayMedium, formatDuration } from "../lib/dates";
import { cn } from "../lib/cn";

interface Props {
  activity: Activity;
  dimmed?: boolean;
  onClick: () => void;
}

function endpointsFromName(name: string): { start: string; end: string } | null {
  const m = name.match(/^(.+?)\s*(?:→|>)\s*(.+)$/);
  if (!m) return null;
  return { start: m[1]!.trim(), end: m[2]!.trim() };
}

export function TravelCard({ activity, dimmed, onClick }: Props) {
  const fallback = endpointsFromName(activity.name);
  const start = activity.startLocation?.trim() || fallback?.start || "—";
  const end = activity.endLocation?.trim() || fallback?.end || "—";
  const route = [start, ...activity.via.map((v) => v.location), end];
  const duration = formatDuration(
    activity.date,
    activity.bookingTime,
    activity.arrivalDate ?? activity.date,
    activity.arrivalTime,
  );
  const arrivalDate = activity.arrivalDate ?? activity.date;
  const sameDay = arrivalDate === activity.date;
  const hasLayovers = activity.via.length > 0;

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn(
        "flex w-full cursor-pointer flex-col gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 ring-1 ring-sky-200 text-left transition active:scale-[0.99]",
        activity.completed && "opacity-60",
        dimmed && "opacity-70",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-stone-500">
          <span className="text-base leading-none" aria-hidden>
            {transportEmoji(activity.transportType)}
          </span>
          <span className="font-medium text-stone-700">
            {activity.transportType ?? "Travel"}
          </span>
          {activity.provider && (
            <>
              <span className="text-stone-300">·</span>
              <span className="truncate">{activity.provider}</span>
            </>
          )}
          {activity.flightNumber && (
            <>
              <span className="text-stone-300">·</span>
              <span className="font-mono text-[11px] text-stone-700">
                {activity.flightNumber}
              </span>
            </>
          )}
        </div>
        {activity.link && (
          <ExternalLink size={12} className="shrink-0 text-stone-400" />
        )}
      </div>

      <div
        className={cn(
          "flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-base font-semibold text-stone-900",
          activity.completed && "line-through decoration-stone-400",
        )}
      >
        {route.map((loc, i) => (
          <span key={i} className="flex items-baseline gap-1.5">
            <span className="truncate">{loc}</span>
            {i < route.length - 1 && (
              <span className="text-stone-400">›</span>
            )}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-stone-600">
        <span className="font-semibold text-accent">
          {activity.bookingTime ?? "—"}
          <span className="ml-1.5 font-normal text-stone-500">
            {formatDayMedium(activity.date)}
          </span>
        </span>
        <span className="text-stone-400">→</span>
        <span className="font-semibold text-accent">
          {activity.arrivalTime ?? "—"}
          {!sameDay && (
            <span className="ml-1.5 font-normal text-stone-500">
              {formatDayMedium(arrivalDate)}
            </span>
          )}
        </span>
        {duration && (
          <>
            <span className="text-stone-300">·</span>
            <span>{duration}</span>
          </>
        )}
        {hasLayovers && (
          <>
            <span className="text-stone-300">·</span>
            <span>
              {activity.via.length} stop{activity.via.length === 1 ? "" : "s"}
            </span>
          </>
        )}
      </div>

      {(activity.bookingRef || activity.notes) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-stone-500">
          {activity.bookingRef && (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 font-mono text-stone-700">
              {activity.bookingRef}
            </span>
          )}
          {activity.notes && (
            <span className="whitespace-pre-line text-stone-600">
              {activity.notes}
            </span>
          )}
        </div>
      )}
    </article>
  );
}
