import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ExternalLink,
  GripVertical,
  MapPin,
  Ticket,
  TicketCheck,
} from "lucide-react";
import type { Activity } from "@shared/types";
import { CATEGORY_META } from "@shared/types";
import { api, appleMapsUrl, photoUrl } from "../lib/api";
import { cn } from "../lib/cn";

interface Props {
  activity: Activity;
  dimmed?: boolean;
  draggable?: boolean;
  onEdit: () => void;
}

const CARD_HEIGHT = 124;

export function ActivityCard({ activity, dimmed, draggable, onEdit }: Props) {
  const qc = useQueryClient();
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
        transition,
      }
    : undefined;

  const toggle = useMutation({
    mutationFn: () =>
      api.updateActivity(activity.id, { completed: !activity.completed }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["days"] }),
  });

  const [imgFailed, setImgFailed] = useState(false);
  const isTransit = activity.category === "Transit";
  const showPhoto = !!activity.photoName && !imgFailed && !isTransit;
  const ticketWarn = activity.requiresTicket && !activity.ticketPurchased;
  const hasTimeInfo =
    !!activity.bookingTime ||
    !!activity.bestVisitTime ||
    !!activity.openingHours;

  return (
    <article
      ref={draggable ? setNodeRef : undefined}
      style={{ ...style, height: CARD_HEIGHT }}
      className={cn(
        "relative flex overflow-hidden rounded-2xl border border-stone-200 bg-white ring-1 transition",
        meta.ring,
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
          className={cn(
            "flex w-7 shrink-0 touch-none cursor-grab items-center justify-center border-r border-stone-200 bg-stone-50 text-stone-400 active:cursor-grabbing",
            isDragging && "cursor-grabbing",
          )}
        >
          <GripVertical size={14} />
        </button>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          className="flex min-h-0 flex-1 flex-col justify-center px-3 text-left"
        >
          <div className="flex items-center gap-1.5">
            <h3
              className={cn(
                "min-w-0 flex-1 truncate text-sm font-semibold text-stone-900",
                activity.completed && "line-through decoration-stone-400",
              )}
            >
              {activity.name}
            </h3>
            {activity.link && (
              <ExternalLink size={12} className="shrink-0 text-stone-400" />
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
            {isTransit ? (
              (activity.bookingTime || activity.arrivalTime) ? (
                <span className="font-semibold text-accent">
                  {activity.bookingTime ?? "—"} → {activity.arrivalTime ?? "—"}
                </span>
              ) : (
                <span className="text-stone-500">
                  {meta.emoji} {activity.category}
                </span>
              )
            ) : (
              <>
                {activity.bookingTime && (
                  <span className="font-semibold text-accent">
                    {activity.bookingTime}
                  </span>
                )}
                {activity.bestVisitTime && (
                  <span className="text-stone-500">
                    Best: {activity.bestVisitTime}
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
        </button>

        <div className="flex shrink-0 items-stretch border-t border-stone-200 text-[11px]">
          {isTransit ? (
            <div className="flex min-w-0 flex-1 items-center px-2.5 py-1.5">
              {activity.bookingRef ? (
                <span className="truncate text-stone-700">
                  Ref: {activity.bookingRef}
                </span>
              ) : (
                <span className="text-stone-400">Add booking ref…</span>
              )}
            </div>
          ) : (
            <a
              href={appleMapsUrl(
                activity.locationLabel ?? activity.name,
                activity.lat,
                activity.lon,
              )}
              onClick={(e) => e.stopPropagation()}
              draggable={false}
              className="flex min-w-0 flex-1 items-center gap-1 px-2.5 py-1.5 transition active:bg-stone-100"
            >
              <MapPin size={11} className="shrink-0 text-stone-500" />
              <span className="min-w-0 flex-1 truncate text-stone-700">
                {activity.locationLabel ?? activity.name}
              </span>
            </a>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggle.mutate();
            }}
            aria-label={activity.completed ? "Mark not done" : "Mark done"}
            className={cn(
              "flex shrink-0 items-center gap-1 border-l border-stone-200 px-2.5 py-1.5 font-medium transition active:bg-stone-100",
              activity.completed ? "text-emerald-700" : "text-stone-600",
            )}
          >
            <span
              className={cn(
                "flex h-3.5 w-3.5 items-center justify-center rounded border",
                activity.completed
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-stone-300",
              )}
            >
              {activity.completed && <Check size={10} strokeWidth={3} />}
            </span>
            Done
          </button>
        </div>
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
