import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ExternalLink,
  GripVertical,
  MapPin,
  Ticket,
  TicketCheck,
} from "lucide-react";
import type { Activity } from "@shared/types";
import { CATEGORY_META, transportEmoji } from "@shared/types";
import { appleMapsUrl, photoUrl } from "../lib/api";
import { cn } from "../lib/cn";

interface Props {
  activity: Activity;
  dimmed?: boolean;
  draggable?: boolean;
  onEdit: () => void;
}

const CARD_HEIGHT = 124;

export function ActivityCard({ activity, dimmed, draggable, onEdit }: Props) {
  const meta = CATEGORY_META[activity.category];

  const sortable = useSortable({
    id: activity.id,
    disabled: !draggable,
  });
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    sortable;

  const style = draggable
    ? {
        transform: CSS.Transform.toString(transform),
        transition: isDragging ? "none" : transition,
      }
    : undefined;

  const [imgFailed, setImgFailed] = useState(false);
  const isTransit = activity.category === "Transit";
  const showPhoto = !!activity.photoName && !imgFailed && !isTransit;
  const ticketWarn = activity.requiresTicket && !activity.ticketPurchased;
  const hasTimeInfo =
    !!activity.bookingTime ||
    !!activity.openingHours;

  return (
    <article
      ref={draggable ? setNodeRef : undefined}
      style={{ ...style, height: CARD_HEIGHT }}
      className={cn(
        "relative flex overflow-hidden rounded-2xl border border-stone-200 bg-white ring-1 transition-[opacity,box-shadow,background-color,border-color,color] [-webkit-touch-callout:none]",
        meta.ring,
        draggable && "select-none",
        isDragging && "z-10 shadow-xl shadow-stone-400/40",
        activity.completed && "opacity-60",
        dimmed && "opacity-70",
      )}
    >
      {draggable && (
        <button
          type="button"
          aria-label="Reorder"
          {...attributes}
          {...listeners}
          onContextMenu={(e) => e.preventDefault()}
          className={cn(
            "flex w-9 shrink-0 touch-none cursor-grab select-none items-center justify-center border-r border-stone-200 bg-stone-50 text-stone-400 [-webkit-touch-callout:none] active:cursor-grabbing",
            isDragging && "cursor-grabbing",
          )}
        >
          <GripVertical size={14} />
        </button>
      )}

      <div
        role="button"
        tabIndex={0}
        onClick={onEdit}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onEdit();
          }
        }}
        className="flex min-w-0 flex-1 cursor-pointer flex-col justify-center px-3 py-2 text-left"
      >
        <div className="flex items-center gap-1.5">
          <h3
            className={cn(
              "min-w-0 flex-1 truncate text-sm font-semibold text-stone-900",
              activity.completed && "line-through decoration-stone-400",
            )}
          >
            {isTransit && (activity.startLocation || activity.endLocation)
              ? `${activity.startLocation ?? "—"} → ${activity.endLocation ?? "—"}`
              : activity.name}
          </h3>
          {activity.link && (
            <ExternalLink size={12} className="shrink-0 text-stone-400" />
          )}
        </div>

        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
          {isTransit ? (
            <>
              {activity.transportType && (
                <span className="text-stone-500">
                  {transportEmoji(activity.transportType)} {activity.transportType}
                </span>
              )}
              {(activity.bookingTime || activity.arrivalTime) && (
                <span className="font-semibold text-accent">
                  {activity.bookingTime ?? "—"} → {activity.arrivalTime ?? "—"}
                </span>
              )}
              {activity.bookingRef && (
                <span className="text-stone-500">
                  Ref: {activity.bookingRef}
                </span>
              )}
            </>
          ) : (
            <>
              {activity.bookingTime && (
                <span className="font-semibold text-accent">
                  {activity.bookingTime}
                </span>
              )}
              {activity.openingHours && (
                <span className="text-stone-500">
                  Hrs: {activity.openingHours}
                </span>
              )}
              {!hasTimeInfo && (
                <span className="text-stone-500">
                  {meta.emoji} {activity.category}
                </span>
              )}
            </>
          )}
        </div>

        {!isTransit && (
          <a
            href={appleMapsUrl(
              activity.locationLabel ?? activity.name,
              activity.lat,
              activity.lon,
            )}
            onClick={(e) => e.stopPropagation()}
            draggable={false}
            className="-mx-1 mt-0.5 flex shrink-0 items-center gap-1 self-start rounded-md px-1 py-0.5 text-[11px] text-stone-600 underline decoration-stone-300 underline-offset-2 transition active:bg-stone-100"
          >
            <MapPin size={11} className="shrink-0 text-stone-500" />
            <span className="truncate">
              {activity.locationLabel ?? activity.name}
            </span>
          </a>
        )}

        {!isTransit && activity.requiresTicket && (
          <div className="mt-1 flex">
            <span
              className={cn(
                "flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                ticketWarn
                  ? "bg-rose-100 text-rose-700"
                  : "bg-emerald-100 text-emerald-700",
              )}
            >
              {ticketWarn ? <Ticket size={9} /> : <TicketCheck size={9} />}
              {ticketWarn ? "Buy ticket" : "Ticket booked"}
            </span>
          </div>
        )}
      </div>

      {showPhoto && (
        <div className="m-2 aspect-square h-[calc(100%-1rem)] shrink-0 overflow-hidden rounded-xl bg-stone-100">
          <img
            src={photoUrl(activity.id, 300, 300)}
            onError={() => setImgFailed(true)}
            alt=""
            draggable={false}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        </div>
      )}
    </article>
  );
}
