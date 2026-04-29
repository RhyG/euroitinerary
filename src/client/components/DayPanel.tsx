import { lazy, Suspense, useMemo, useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clock, List, Map as MapIcon } from "lucide-react";
import type { Activity, Day } from "@shared/types";
import { ActivityCard } from "./ActivityCard";
import { ActivitySheet } from "./ActivitySheet";
import { api } from "../lib/api";

const DayMap = lazy(() =>
  import("./DayMap").then((m) => ({ default: m.DayMap })),
);
import { formatDayLong } from "../lib/dates";
import { cn } from "../lib/cn";

interface Props {
  day: Day;
  today: string;
}

export function DayPanel({ day, today }: Props) {
  const qc = useQueryClient();
  const [orderedIds, setOrderedIds] = useState<string[] | null>(null);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [view, setView] = useState<"list" | "map">("list");
  const isPast = day.date < today;
  const isToday = day.date === today;

  const reorder = useMutation({
    mutationFn: (ids: string[]) => api.reorder(day.date, ids),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["days"] }),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  const { ids, ordered } = useMemo(() => {
    const byId = new Map(day.activities.map((a) => [a.id, a]));
    const serverIds = day.activities.map((a) => a.id);
    let resolved = serverIds;
    if (orderedIds) {
      const serverSet = new Set(serverIds);
      const localSet = new Set(orderedIds);
      const reconciled = orderedIds.filter((id) => serverSet.has(id));
      for (const id of serverIds) {
        if (!localSet.has(id)) reconciled.push(id);
      }
      resolved = reconciled;
    }
    return {
      ids: resolved,
      ordered: resolved
        .map((id) => byId.get(id))
        .filter((a): a is Activity => !!a),
    };
  }, [orderedIds, day.activities]);

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = ids.indexOf(String(active.id));
    const newIdx = ids.indexOf(String(over.id));
    if (oldIdx < 0 || newIdx < 0) return;
    const next = arrayMove(ids, oldIdx, newIdx);
    setOrderedIds(next);
    reorder.mutate(next);
  }

  function sortByTime() {
    const groups = new Map<string | null, string[]>();
    let lastTimedId: string | null = null;
    for (const a of ordered) {
      if (a.bookingTime) {
        lastTimedId = a.id;
      } else {
        const list = groups.get(lastTimedId) ?? [];
        list.push(a.id);
        groups.set(lastTimedId, list);
      }
    }
    const timedSorted = ordered
      .filter((a) => a.bookingTime)
      .sort((a, b) => a.bookingTime!.localeCompare(b.bookingTime!));
    const next: string[] = [];
    for (const id of groups.get(null) ?? []) next.push(id);
    for (const t of timedSorted) {
      next.push(t.id);
      for (const id of groups.get(t.id) ?? []) next.push(id);
    }
    setOrderedIds(next);
    reorder.mutate(next);
  }

  const timedCount = day.activities.filter((a) => a.bookingTime).length;

  return (
    <div className="px-4 pb-32 pt-4">
      <div className="mb-4">
        <div className="flex items-baseline justify-between">
          <h2
            className={cn(
              "text-2xl font-semibold tracking-tight text-stone-900",
              isPast && "text-stone-500",
            )}
          >
            {formatDayLong(day.date)}
          </h2>
          {isToday && (
            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent">
              Today
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="text-sm text-stone-500">{day.location}</p>
          <div className="flex items-center gap-1.5">
            {view === "list" && timedCount >= 2 && (
              <button
                type="button"
                onClick={sortByTime}
                className="flex items-center gap-1 rounded-full bg-stone-200 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 active:bg-stone-300"
              >
                <Clock size={11} />
                Sort by time
              </button>
            )}
            {day.activities.length > 0 && (
              <button
                type="button"
                onClick={() => setView(view === "list" ? "map" : "list")}
                aria-label={view === "list" ? "Show map" : "Show list"}
                className="flex items-center gap-1 rounded-full bg-stone-200 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 active:bg-stone-300"
              >
                {view === "list" ? <MapIcon size={11} /> : <List size={11} />}
                {view === "list" ? "Map" : "List"}
              </button>
            )}
          </div>
        </div>
      </div>

      {day.activities.length === 0 && (
        <p className="rounded-xl border border-dashed border-stone-300 px-4 py-8 text-center text-sm text-stone-500">
          Nothing planned yet
        </p>
      )}

      {view === "map" && ordered.length > 0 && (
        <div
          data-no-swipe
          className="h-[70vh] overflow-hidden rounded-2xl border border-stone-200"
        >
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center text-sm text-stone-500">
                Loading map…
              </div>
            }
          >
            <DayMap activities={ordered} />
          </Suspense>
        </div>
      )}

      {view === "list" && ordered.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {ordered.map((a) => (
                <ActivityCard
                  key={a.id}
                  activity={a}
                  dimmed={isPast}
                  draggable
                  onEdit={() => setEditing(a)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {editing && (
        <ActivitySheet
          mode="edit"
          activity={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
