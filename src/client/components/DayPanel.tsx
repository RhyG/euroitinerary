import { useState } from "react";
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
import type { Activity, Day } from "@shared/types";
import { ActivityCard } from "./ActivityCard";
import { ActivitySheet } from "./ActivitySheet";
import { api } from "../lib/api";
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

  const ids = orderedIds ?? day.activities.map((a) => a.id);
  const byId = new Map(day.activities.map((a) => [a.id, a]));
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean) as Activity[];

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(ids, oldIndex, newIndex);
    setOrderedIds(next);
    reorder.mutate(next);
  }

  return (
    <div className="px-4 pb-32 pt-4">
      <div className="mb-4">
        <div className="flex items-baseline justify-between">
          <h2
            className={cn(
              "text-2xl font-semibold tracking-tight",
              isPast && "text-slate-400",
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
        <p className="text-sm text-slate-500">{day.location}</p>
      </div>

      {ordered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-800 px-4 py-8 text-center text-sm text-slate-500">
          No activities for this day
        </p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {ordered.map((a) => (
                <ActivityCard
                  key={a.id}
                  activity={a}
                  dimmed={isPast}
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
