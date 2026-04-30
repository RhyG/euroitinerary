import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Plus, Trash2, X } from "lucide-react";
import {
  TRANSPORT_TYPES,
  type Activity,
  type ActivityCreate,
  type ActivityUpdate,
  type ViaStop,
} from "@shared/types";
import { api } from "../lib/api";
import { cn } from "../lib/cn";

interface CreateProps {
  mode: "create";
  defaultDate: string;
  onClose: () => void;
}
interface EditProps {
  mode: "edit";
  activity: Activity;
  onClose: () => void;
}
type Props = CreateProps | EditProps;

interface FormState {
  date: string;
  startLocation: string;
  endLocation: string;
  transportType: string;
  provider: string;
  flightNumber: string;
  bookingRef: string;
  bookingTime: string;
  arrivalTime: string;
  arrivalDate: string;
  via: ViaStop[];
  link: string;
  notes: string;
  completed: boolean;
}

function endpointsFromName(name: string): { start: string; end: string } | null {
  const m = name.match(/^(.+?)\s*(?:→|>)\s*(.+)$/);
  if (!m) return null;
  return { start: m[1]!.trim(), end: m[2]!.trim() };
}

function fromActivity(a: Activity): FormState {
  const fb = endpointsFromName(a.name);
  return {
    date: a.date,
    startLocation: a.startLocation?.trim() || fb?.start || "",
    endLocation: a.endLocation?.trim() || fb?.end || "",
    transportType: a.transportType ?? "",
    provider: a.provider ?? "",
    flightNumber: a.flightNumber ?? "",
    bookingRef: a.bookingRef ?? "",
    bookingTime: a.bookingTime ?? "",
    arrivalTime: a.arrivalTime ?? "",
    arrivalDate: a.arrivalDate ?? "",
    via: a.via ?? [],
    link: a.link ?? "",
    notes: a.notes ?? "",
    completed: a.completed,
  };
}

function emptyForm(date: string): FormState {
  return {
    date,
    startLocation: "",
    endLocation: "",
    transportType: "",
    provider: "",
    flightNumber: "",
    bookingRef: "",
    bookingTime: "",
    arrivalTime: "",
    arrivalDate: "",
    via: [],
    link: "",
    notes: "",
    completed: false,
  };
}

function deriveName(f: FormState): string {
  const start = f.startLocation.trim();
  const end = f.endLocation.trim();
  if (start && end) return `${start} → ${end}`;
  return start || end || "Travel";
}

function toCreatePayload(f: FormState): ActivityCreate {
  return {
    date: f.date,
    location: f.startLocation.trim() || "Unknown",
    name: deriveName(f),
    category: "Transit",
    locationLabel: null,
    placeId: null,
    openingHours: null,
    bookingTime: f.bookingTime || null,
    arrivalTime: f.arrivalTime || null,
    arrivalDate: f.arrivalDate || null,
    bookingRef: f.bookingRef.trim() || null,
    transportType: f.transportType.trim() || null,
    startLocation: f.startLocation.trim() || null,
    endLocation: f.endLocation.trim() || null,
    flightNumber: f.flightNumber.trim() || null,
    provider: f.provider.trim() || null,
    via: f.via.filter((v) => v.location.trim().length > 0),
    requiresTicket: false,
    ticketPurchased: false,
    link: f.link.trim() || undefined,
    notes: f.notes.trim() || null,
  };
}

function toUpdatePayload(f: FormState): ActivityUpdate {
  return { ...toCreatePayload(f), completed: f.completed };
}

function lookupUrl(transportType: string, flightNumber: string, ref: string): string | null {
  const type = transportType.toLowerCase();
  const trimmedFlight = flightNumber.trim();
  const trimmedRef = ref.trim();
  if (type === "flight" && trimmedFlight) {
    const code = trimmedFlight.replace(/\s+/g, "");
    return `https://flightaware.com/live/flight/${encodeURIComponent(code)}`;
  }
  const q = trimmedFlight || trimmedRef;
  if (!q) return null;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

export function TravelSheet(props: Props) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() =>
    props.mode === "edit" ? fromActivity(props.activity) : emptyForm(props.defaultDate),
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [props]);

  const save = useMutation({
    mutationFn: async () => {
      if (props.mode === "edit") {
        return api.updateActivity(props.activity.id, toUpdatePayload(form));
      }
      return api.createActivity(toCreatePayload(form));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["days"] });
      props.onClose();
    },
  });

  const remove = useMutation({
    mutationFn: () => {
      if (props.mode !== "edit") throw new Error("not edit");
      return api.deleteActivity(props.activity.id);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["days"] });
      props.onClose();
    },
  });

  const canSave =
    form.startLocation.trim().length > 0 &&
    form.endLocation.trim().length > 0 &&
    !!form.date;

  const isFlight = form.transportType.toLowerCase() === "flight";
  const lookup = lookupUrl(form.transportType, form.flightNumber, form.bookingRef);

  function updateVia(idx: number, patch: Partial<ViaStop>) {
    setForm((f) => ({
      ...f,
      via: f.via.map((v, i) => (i === idx ? { ...v, ...patch } : v)),
    }));
  }
  function addVia() {
    setForm((f) => ({
      ...f,
      via: [
        ...f.via,
        { location: "", arrivalTime: null, departureTime: null, flightNumber: null },
      ],
    }));
  }
  function removeVia(idx: number) {
    setForm((f) => ({ ...f, via: f.via.filter((_, i) => i !== idx) }));
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={props.onClose}
      />
      <div className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-stone-200 bg-shore sm:max-h-[85dvh] sm:max-w-lg sm:rounded-3xl sm:border">
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200 px-5 py-3">
          <h2 className="text-lg font-semibold text-stone-900">
            {props.mode === "edit" ? "Edit travel" : "Add travel"}
          </h2>
          <button
            type="button"
            onClick={props.onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:text-stone-800"
          >
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave) save.mutate();
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {props.mode === "edit" && (
              <button
                type="button"
                onClick={() => setForm({ ...form, completed: !form.completed })}
                className={cn(
                  "flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition",
                  form.completed
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-stone-300 bg-white text-stone-700",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded border",
                    form.completed
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-stone-300",
                  )}
                >
                  {form.completed && (
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <polyline points="4 11 8 15 16 6" />
                    </svg>
                  )}
                </span>
                {form.completed ? "Done" : "Mark as done"}
              </button>
            )}

            <Field label="Transport">
              <select
                value={form.transportType}
                onChange={(e) => setForm({ ...form, transportType: e.target.value })}
                className={inputCls}
              >
                <option value="">—</option>
                {TRANSPORT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="From">
                <input
                  type="text"
                  value={form.startLocation}
                  onChange={(e) => setForm({ ...form, startLocation: e.target.value })}
                  className={inputCls}
                  placeholder="e.g. Brisbane"
                />
              </Field>
              <Field label="To">
                <input
                  type="text"
                  value={form.endLocation}
                  onChange={(e) => setForm({ ...form, endLocation: e.target.value })}
                  className={inputCls}
                  placeholder="e.g. Dubai"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Departure date">
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Departure time">
                <input
                  type="time"
                  value={form.bookingTime}
                  onChange={(e) => setForm({ ...form, bookingTime: e.target.value })}
                  className={inputCls}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Arrival date">
                <input
                  type="date"
                  value={form.arrivalDate || form.date}
                  onChange={(e) => setForm({ ...form, arrivalDate: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Arrival time">
                <input
                  type="time"
                  value={form.arrivalTime}
                  onChange={(e) => setForm({ ...form, arrivalTime: e.target.value })}
                  className={inputCls}
                />
              </Field>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs uppercase tracking-wide text-stone-500">
                  Layovers / via
                </span>
                <button
                  type="button"
                  onClick={addVia}
                  className="flex items-center gap-1 rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-medium text-stone-700 active:bg-stone-300"
                >
                  <Plus size={11} />
                  Add stop
                </button>
              </div>
              {form.via.length === 0 && (
                <p className="rounded-xl border border-dashed border-stone-300 px-3 py-2 text-xs text-stone-500">
                  Direct route. Add a stop for layovers or multi-leg trips.
                </p>
              )}
              {form.via.map((stop, idx) => (
                <div
                  key={idx}
                  className="mb-2 space-y-2 rounded-xl border border-stone-200 bg-white p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={stop.location}
                      onChange={(e) => updateVia(idx, { location: e.target.value })}
                      placeholder="Stop location"
                      className={cn(inputCls, "flex-1 py-1.5")}
                    />
                    <button
                      type="button"
                      onClick={() => removeVia(idx)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 hover:text-rose-600"
                      aria-label="Remove stop"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="time"
                      value={stop.arrivalTime ?? ""}
                      onChange={(e) =>
                        updateVia(idx, { arrivalTime: e.target.value || null })
                      }
                      className={cn(inputCls, "py-1.5")}
                      placeholder="Arr"
                    />
                    <input
                      type="time"
                      value={stop.departureTime ?? ""}
                      onChange={(e) =>
                        updateVia(idx, { departureTime: e.target.value || null })
                      }
                      className={cn(inputCls, "py-1.5")}
                      placeholder="Dep"
                    />
                    <input
                      type="text"
                      value={stop.flightNumber ?? ""}
                      onChange={(e) =>
                        updateVia(idx, { flightNumber: e.target.value || null })
                      }
                      className={cn(inputCls, "py-1.5")}
                      placeholder="Next #"
                    />
                  </div>
                </div>
              ))}
            </div>

            {isFlight && (
              <Field label="Flight number">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={form.flightNumber}
                    onChange={(e) => setForm({ ...form, flightNumber: e.target.value })}
                    className={cn(inputCls, "flex-1")}
                    placeholder="e.g. EK 430"
                  />
                  {lookup && (
                    <a
                      href={lookup}
                      target="_blank"
                      rel="noreferrer"
                      className="flex shrink-0 items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-700 active:bg-stone-100"
                    >
                      <ExternalLink size={14} />
                      Look up
                    </a>
                  )}
                </div>
              </Field>
            )}

            <Field label="Provider">
              <input
                type="text"
                value={form.provider}
                onChange={(e) => setForm({ ...form, provider: e.target.value })}
                className={inputCls}
                placeholder={isFlight ? "Airline" : "Operator"}
              />
            </Field>

            <Field label="Booking ref.">
              <input
                type="text"
                value={form.bookingRef}
                onChange={(e) => setForm({ ...form, bookingRef: e.target.value })}
                className={inputCls}
                placeholder="e.g. FWM2PF"
              />
            </Field>

            <Field label="Link">
              <input
                type="url"
                value={form.link}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                placeholder="https://"
                className={inputCls}
              />
            </Field>

            <Field label="Notes">
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={3}
                className={cn(inputCls, "resize-none")}
              />
            </Field>

            {save.isError && <p className="text-sm text-rose-600">Could not save</p>}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-stone-200 px-5 py-3">
            {props.mode === "edit" ? (
              <button
                type="button"
                onClick={() => {
                  if (confirm("Delete this travel item?")) remove.mutate();
                }}
                className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
              >
                <Trash2 size={14} />
                Delete
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={!canSave || save.isPending}
              className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
            >
              {save.isPending ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

const inputCls =
  "w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base text-stone-900 placeholder-stone-400 outline-none focus:border-accent focus:ring-1 focus:ring-accent";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs uppercase tracking-wide text-stone-500">
        {label}
      </span>
      {children}
    </label>
  );
}
