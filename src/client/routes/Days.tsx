import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import useEmblaCarousel from "embla-carousel-react";
import { eachDayOfInterval, format, parseISO } from "date-fns";
import { LogOut, Plane, Plus } from "lucide-react";
import { api } from "../lib/api";
import { DayPanel } from "../components/DayPanel";
import { TabStrip } from "../components/TabStrip";
import { ActivitySheet } from "../components/ActivitySheet";
import { IosInstallHint } from "../components/IosInstallHint";
import { todayIsoLocal } from "../lib/dates";
import type { Day } from "@shared/types";

function fillMissingDates(days: Day[]): Day[] {
  if (days.length === 0) return [];
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const dates = eachDayOfInterval({
    start: parseISO(sorted[0]!.date),
    end: parseISO(sorted[sorted.length - 1]!.date),
  });
  const byDate = new Map(sorted.map((d) => [d.date, d]));
  let lastLocation = sorted[0]!.location;
  return dates.map((d) => {
    const iso = format(d, "yyyy-MM-dd");
    const real = byDate.get(iso);
    if (real) {
      lastLocation = real.location;
      return real;
    }
    return {
      id: `synth-${iso}`,
      date: iso,
      location: lastLocation,
      position: 0,
      activities: [],
    };
  });
}

export function DaysScreen() {
  const params = useParams<{ date?: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const daysQuery = useQuery({ queryKey: ["days"], queryFn: api.days });
  const days = useMemo(
    () => fillMissingDates(daysQuery.data ?? []),
    [daysQuery.data],
  );
  const today = todayIsoLocal();

  const initialDate = useMemo(() => {
    if (params.date) return params.date;
    if (days.length === 0) return today;
    const todayInList = days.find((d) => d.date === today);
    if (todayInList) return today;
    const future = days.find((d) => d.date >= today);
    return (future ?? days[days.length - 1])!.date;
  }, [params.date, days, today]);

  const initialIndex = useMemo(
    () => Math.max(0, days.findIndex((d) => d.date === initialDate)),
    [days, initialDate],
  );

  const [emblaRef, emblaApi] = useEmblaCarousel({
    startIndex: initialIndex,
    duration: 22,
    watchDrag: (_api, e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return true;
      return !target.closest("[data-no-swipe]");
    },
  });
  const [activeIdx, setActiveIdx] = useState(initialIndex);
  const lastSyncedDate = useRef<string | null>(null);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setActiveIdx(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi || days.length === 0) return;
    if (params.date) {
      const idx = days.findIndex((d) => d.date === params.date);
      if (idx >= 0 && idx !== emblaApi.selectedScrollSnap()) {
        emblaApi.scrollTo(idx, true);
      }
    }
  }, [params.date, emblaApi, days]);

  useEffect(() => {
    const day = days[activeIdx];
    if (!day) return;
    if (lastSyncedDate.current === day.date) return;
    lastSyncedDate.current = day.date;
    navigate(`/day/${day.date}`, { replace: true });
  }, [activeIdx, days, navigate]);

  const logout = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: () => {
      qc.clear();
      navigate("/login", { replace: true });
    },
  });

  const [addOpen, setAddOpen] = useState(false);
  const activeDay = days[activeIdx];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-shore/85 backdrop-blur">
        <div className="flex items-center justify-between px-4 pt-3">
          <div className="text-xs uppercase tracking-widest text-stone-500">
            Eurosummer
          </div>
          <div className="flex items-center gap-1">
            <Link
              to="/travel"
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-800"
            >
              <Plane size={13} />
              Travel
            </Link>
            <button
              onClick={() => logout.mutate()}
              className="flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:text-stone-800"
              aria-label="Log out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
        <TabStrip
          days={days}
          activeIdx={activeIdx}
          today={today}
          onPick={(idx) => emblaApi?.scrollTo(idx)}
        />
      </header>

      <div className="flex-1 overflow-hidden">
        {days.length === 0 ? (
          <EmptyState onAdd={() => setAddOpen(true)} />
        ) : (
          <div ref={emblaRef} className="h-full overflow-hidden">
            <div className="flex h-full">
              {days.map((day) => (
                <div
                  key={day.id}
                  className="min-w-0 flex-[0_0_100%] overflow-y-auto"
                >
                  <DayPanel day={day} today={today} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <button
        onClick={() => setAddOpen(true)}
        className="fixed bottom-6 right-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-lg shadow-accent/30 transition active:scale-95"
        aria-label="Add activity"
      >
        <Plus size={26} />
      </button>

      {addOpen && (
        <ActivitySheet
          mode="create"
          defaultDate={activeDay?.date ?? today}
          onClose={() => setAddOpen(false)}
        />
      )}

      <IosInstallHint />
    </div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <p className="mb-4 text-stone-500">
        Nothing here yet. Drop a CSV in <code className="text-stone-700">data/</code> or add an activity.
      </p>
      <button
        onClick={onAdd}
        className="rounded-xl bg-accent px-4 py-2 font-semibold text-white"
      >
        Add activity
      </button>
    </div>
  );
}

export type { Day };
