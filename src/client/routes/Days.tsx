import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import useEmblaCarousel from "embla-carousel-react";
import { LogOut, Plus } from "lucide-react";
import { api } from "../lib/api";
import { DayPanel } from "../components/DayPanel";
import { TabStrip } from "../components/TabStrip";
import { ActivitySheet } from "../components/ActivitySheet";
import { IosInstallHint } from "../components/IosInstallHint";
import { todayIsoLocal } from "../lib/dates";
import type { Day } from "@shared/types";

export function DaysScreen() {
  const params = useParams<{ date?: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const daysQuery = useQuery({ queryKey: ["days"], queryFn: api.days });
  const days = useMemo(() => daysQuery.data ?? [], [daysQuery.data]);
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
      <header className="sticky top-0 z-20 border-b border-slate-800/60 bg-slate-950/85 backdrop-blur">
        <div className="flex items-center justify-between px-4 pt-3">
          <div className="text-xs uppercase tracking-widest text-slate-500">
            Eurosummer
          </div>
          <button
            onClick={() => logout.mutate()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:text-slate-300"
            aria-label="Log out"
          >
            <LogOut size={16} />
          </button>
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
        className="fixed bottom-6 right-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-slate-950 shadow-lg shadow-accent/30 transition active:scale-95"
        aria-label="Add activity"
      >
        <Plus size={26} />
      </button>

      {addOpen && (
        <ActivitySheet
          mode="create"
          defaultDate={activeDay?.date ?? today}
          defaultLocation={activeDay?.location ?? ""}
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
      <p className="mb-4 text-slate-500">
        Nothing here yet. Drop a CSV in <code className="text-slate-300">data/</code> or add an activity.
      </p>
      <button
        onClick={onAdd}
        className="rounded-xl bg-accent px-4 py-2 font-semibold text-slate-950"
      >
        Add activity
      </button>
    </div>
  );
}

export type { Day };
