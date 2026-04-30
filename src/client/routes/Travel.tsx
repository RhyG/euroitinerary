import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, LogOut, Plus } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { TravelCard } from "../components/TravelCard";
import { TravelSheet } from "../components/TravelSheet";
import { todayIsoLocal, formatDayLong } from "../lib/dates";
import type { Activity } from "@shared/types";

export function TravelScreen() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const daysQuery = useQuery({ queryKey: ["days"], queryFn: api.days });
  const today = todayIsoLocal();
  const [editing, setEditing] = useState<Activity | null>(null);
  const [creating, setCreating] = useState(false);

  const travel = useMemo(() => {
    const items: Activity[] = [];
    for (const day of daysQuery.data ?? []) {
      for (const a of day.activities) {
        if (a.category === "Transit") items.push(a);
      }
    }
    items.sort((a, b) => {
      const aKey = `${a.date} ${a.bookingTime ?? "00:00"}`;
      const bKey = `${b.date} ${b.bookingTime ?? "00:00"}`;
      return aKey.localeCompare(bKey);
    });
    return items;
  }, [daysQuery.data]);

  const grouped = useMemo(() => {
    const map = new Map<string, Activity[]>();
    for (const t of travel) {
      const list = map.get(t.date) ?? [];
      list.push(t);
      map.set(t.date, list);
    }
    return Array.from(map.entries());
  }, [travel]);

  const logout = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: () => {
      qc.clear();
      navigate("/login", { replace: true });
    },
  });

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-shore/85 backdrop-blur">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="text-xs uppercase tracking-widest text-stone-500">
            Eurosummer
          </div>
          <div className="flex items-center gap-1">
            <Link
              to="/"
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-800"
            >
              <CalendarDays size={13} />
              Days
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
        <div className="px-4 pb-3">
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
            Travel
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">
            {travel.length} {travel.length === 1 ? "leg" : "legs"}
          </p>
        </div>
      </header>

      <div className="flex-1 px-4 pb-32 pt-4">
        {travel.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 px-4 py-8 text-center text-sm text-stone-500">
            No travel planned yet
          </p>
        ) : (
          <div className="space-y-5">
            {grouped.map(([date, items]) => {
              const isPast = date < today;
              return (
                <div key={date}>
                  <h2
                    className={
                      "mb-2 text-xs font-semibold uppercase tracking-wide " +
                      (isPast ? "text-stone-400" : "text-stone-500")
                    }
                  >
                    {formatDayLong(date)}
                  </h2>
                  <div className="space-y-2">
                    {items.map((t) => (
                      <TravelCard
                        key={t.id}
                        activity={t}
                        dimmed={isPast}
                        onClick={() => setEditing(t)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <button
        onClick={() => setCreating(true)}
        className="fixed bottom-6 right-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-lg shadow-accent/30 transition active:scale-95"
        aria-label="Add travel"
      >
        <Plus size={26} />
      </button>

      {editing && (
        <TravelSheet
          mode="edit"
          activity={editing}
          onClose={() => setEditing(null)}
        />
      )}
      {creating && (
        <TravelSheet
          mode="create"
          defaultDate={today}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  );
}
