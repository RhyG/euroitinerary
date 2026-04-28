import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronRight,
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
  onEdit: () => void;
}

export function ActivityCard({ activity, dimmed, onEdit }: Props) {
  const qc = useQueryClient();
  const meta = CATEGORY_META[activity.category];

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: activity.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const toggle = useMutation({
    mutationFn: () =>
      api.updateActivity(activity.id, { completed: !activity.completed }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["days"] }),
  });

  const [imgFailed, setImgFailed] = useState(false);
  const showPhoto = !!activity.photoName && !imgFailed;

  const ticketWarn = activity.requiresTicket && !activity.ticketPurchased;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative rounded-2xl border bg-slate-900/80 ring-1 transition",
        meta.ring,
        "border-slate-800/70",
        activity.completed && "opacity-60",
        isDragging && "z-10 shadow-xl shadow-black/50",
        dimmed && "opacity-70",
      )}
    >
      <button
        type="button"
        onClick={onEdit}
        className="block w-full text-left"
      >
        <div className="flex items-stretch">
          <div
            className={cn(
              "flex w-10 shrink-0 items-start justify-center pt-3.5 text-base",
              meta.color,
            )}
            aria-hidden
          >
            {meta.emoji}
          </div>
          <div className="min-w-0 flex-1 py-3 pr-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3
                  className={cn(
                    "truncate text-base font-semibold",
                    activity.completed && "line-through decoration-slate-500",
                  )}
                >
                  {activity.name}
                </h3>
                <p className="text-xs text-slate-500">
                  <span className={cn("font-medium", meta.color)}>
                    {activity.category}
                  </span>
                </p>
              </div>
              {activity.requiresTicket && (
                <span
                  className={cn(
                    "flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    ticketWarn
                      ? "bg-rose-500/15 text-rose-300"
                      : "bg-emerald-500/15 text-emerald-300",
                  )}
                >
                  {ticketWarn ? <Ticket size={10} /> : <TicketCheck size={10} />}
                  {ticketWarn ? "Buy" : "Ticket"}
                </span>
              )}
            </div>

            {(activity.bookingTime ||
              activity.bestVisitTime ||
              activity.openingHours) && (
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                {activity.bookingTime && (
                  <span className="font-semibold text-accent">
                    {activity.bookingTime}
                  </span>
                )}
                {activity.bestVisitTime && (
                  <span className="text-slate-400">
                    Best: {activity.bestVisitTime}
                  </span>
                )}
                {activity.openingHours && (
                  <span className="text-slate-500">
                    Hrs: {activity.openingHours}
                  </span>
                )}
              </div>
            )}

            {activity.notes && (
              <p className="mt-2 line-clamp-2 text-sm text-slate-300">
                {activity.notes}
              </p>
            )}

            {activity.link && (
              <a
                href={activity.link}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="mt-2 inline-flex items-center gap-1 text-xs text-accent hover:underline"
              >
                <ExternalLink size={12} />
                Booking link
              </a>
            )}
          </div>
          <div
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            className="flex w-8 cursor-grab items-center justify-center text-slate-600 active:cursor-grabbing"
            aria-label="Drag to reorder"
          >
            <GripVertical size={16} />
          </div>
        </div>
      </button>

      {showPhoto && (
        <div className="overflow-hidden border-t border-slate-800/70">
          <img
            src={photoUrl(activity.id, 800, 400)}
            onError={() => setImgFailed(true)}
            alt={activity.locationLabel ?? activity.name}
            className="h-44 w-full object-cover"
            loading="lazy"
          />
        </div>
      )}

      <a
        href={appleMapsUrl(
          activity.locationLabel ?? activity.name,
          activity.lat,
          activity.lon,
        )}
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-2 border-t border-slate-800/70 px-3 py-2.5 transition active:bg-slate-800/60"
      >
        <MapPin size={14} className="shrink-0 text-slate-500" />
        <span className="min-w-0 flex-1 truncate text-sm text-slate-300">
          {activity.locationLabel ?? activity.name}
        </span>
        <ChevronRight size={16} className="shrink-0 text-slate-500" />
      </a>

      <div className="flex items-center justify-between border-t border-slate-800/70 px-3 py-2">
        <button
          onClick={() => toggle.mutate()}
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs",
            activity.completed
              ? "text-emerald-400"
              : "text-slate-400 hover:text-slate-200",
          )}
        >
          <span
            className={cn(
              "flex h-4 w-4 items-center justify-center rounded border",
              activity.completed
                ? "border-emerald-400 bg-emerald-400 text-slate-950"
                : "border-slate-600",
            )}
          >
            {activity.completed && <Check size={12} strokeWidth={3} />}
          </span>
          {activity.completed ? "Done" : "Mark done"}
        </button>
      </div>
    </div>
  );
}
