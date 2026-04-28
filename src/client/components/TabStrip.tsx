import { useEffect, useRef } from "react";
import type { Day } from "@shared/types";
import { cn } from "../lib/cn";
import { formatDayPill } from "../lib/dates";

interface Props {
  days: Day[];
  activeIdx: number;
  today: string;
  onPick: (idx: number) => void;
}

const CITY_DOTS: Record<string, string> = {
  Rome: "bg-amber-400",
  Montepulciano: "bg-emerald-400",
  Athens: "bg-sky-400",
  Santorini: "bg-violet-400",
};

function dotColor(location: string): string {
  return CITY_DOTS[location] ?? "bg-slate-400";
}

export function TabStrip({ days, activeIdx, today, onPick }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const child = el.children[activeIdx] as HTMLElement | undefined;
    if (child) {
      const target =
        child.offsetLeft - el.clientWidth / 2 + child.clientWidth / 2;
      el.scrollTo({ left: target, behavior: "smooth" });
    }
  }, [activeIdx]);

  return (
    <div
      ref={ref}
      className="no-scrollbar flex gap-1 overflow-x-auto px-3 py-2"
    >
      {days.map((day, idx) => {
        const isActive = idx === activeIdx;
        const isPast = day.date < today;
        const isToday = day.date === today;
        const { weekday, day: dom } = formatDayPill(day.date);
        return (
          <button
            key={day.id}
            onClick={() => onPick(idx)}
            className={cn(
              "flex min-w-[3.25rem] flex-col items-center rounded-xl px-2 py-1.5 transition",
              isActive ? "bg-slate-800 text-slate-100" : "text-slate-400",
              isPast && !isActive && "opacity-50",
            )}
          >
            <span className="text-[10px] uppercase tracking-wider">
              {weekday}
            </span>
            <span
              className={cn(
                "text-base font-semibold leading-none",
                isToday && !isActive && "text-accent",
              )}
            >
              {dom}
            </span>
            <span
              className={cn(
                "mt-1 h-1 w-1 rounded-full",
                dotColor(day.location),
              )}
              title={day.location}
            />
          </button>
        );
      })}
    </div>
  );
}
