import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2, X } from "lucide-react";
import {
  CATEGORIES,
  TRANSPORT_TYPES,
  type Activity,
  type ActivityCreate,
  type ActivityUpdate,
  type Category,
} from "@shared/types";
import { api } from "../lib/api";
import { cn } from "../lib/cn";
import { LocationAutocomplete } from "./LocationAutocomplete";

interface CreateProps {
  mode: "create";
  defaultDate: string;
  defaultLocation: string;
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
  location: string;
  name: string;
  category: Category;
  locationLabel: string;
  placeId: string | null;
  openingHours: string;
  bookingTime: string;
  arrivalTime: string;
  bookingRef: string;
  transportType: string;
  startLocation: string;
  endLocation: string;
  requiresTicket: boolean;
  ticketPurchased: boolean;
  link: string;
  notes: string;
  completed: boolean;
}

function fromActivity(a: Activity): FormState {
  return {
    date: a.date,
    location: a.location,
    name: a.name,
    category: a.category,
    locationLabel: a.locationLabel ?? "",
    placeId: a.placeId,
    openingHours: a.openingHours ?? "",
    bookingTime: a.bookingTime ?? "",
    arrivalTime: a.arrivalTime ?? "",
    bookingRef: a.bookingRef ?? "",
    transportType: a.transportType ?? "",
    startLocation: a.startLocation ?? "",
    endLocation: a.endLocation ?? "",
    requiresTicket: a.requiresTicket,
    ticketPurchased: a.ticketPurchased,
    link: a.link ?? "",
    notes: a.notes ?? "",
    completed: a.completed,
  };
}

function deriveName(f: FormState): string {
  if (f.category === "Transit") {
    const start = f.startLocation.trim();
    const end = f.endLocation.trim();
    if (start && end) return `${start} → ${end}`;
    return start || end || f.name.trim();
  }
  return f.name.trim();
}

function toCreatePayload(f: FormState): ActivityCreate {
  return {
    date: f.date,
    location: f.location.trim() || "Unknown",
    name: deriveName(f),
    category: f.category,
    locationLabel: f.locationLabel.trim() || null,
    placeId: f.placeId,
    openingHours: f.openingHours.trim() || null,
    bookingTime: f.bookingTime || null,
    arrivalTime: f.arrivalTime || null,
    bookingRef: f.bookingRef.trim() || null,
    transportType: f.transportType.trim() || null,
    startLocation: f.startLocation.trim() || null,
    endLocation: f.endLocation.trim() || null,
    requiresTicket: f.requiresTicket,
    ticketPurchased: f.requiresTicket ? f.ticketPurchased : false,
    link: f.link.trim() || undefined,
    notes: f.notes.trim() || null,
  };
}

function toUpdatePayload(f: FormState): ActivityUpdate {
  return { ...toCreatePayload(f), completed: f.completed };
}

export function ActivitySheet(props: Props) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() => {
    if (props.mode === "edit") return fromActivity(props.activity);
    return {
      date: props.defaultDate,
      location: props.defaultLocation || "Rome",
      name: "",
      category: "Other",
      locationLabel: "",
      placeId: null,
      openingHours: "",
      bookingTime: "",
      arrivalTime: "",
      bookingRef: "",
      transportType: "",
      startLocation: "",
      endLocation: "",
      requiresTicket: false,
      ticketPurchased: false,
      link: "",
      notes: "",
      completed: false,
    };
  });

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
    form.category === "Transit"
      ? form.startLocation.trim().length > 0 &&
        form.endLocation.trim().length > 0 &&
        !!form.date &&
        form.location.trim().length > 0
      : form.name.trim().length > 0 &&
        !!form.date &&
        form.location.trim().length > 0;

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
            {props.mode === "edit"
              ? form.category === "Transit"
                ? "Edit travel"
                : "Edit activity"
              : "Add activity"}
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
              onClick={() =>
                setForm({ ...form, completed: !form.completed })
              }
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

          {form.category !== "Transit" && (
            <Field label="Name">
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                autoFocus={props.mode === "create"}
                className={inputCls}
              />
            </Field>
          )}

          {form.category === "Transit" ? (
            <Field label="Date">
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputCls}
              />
            </Field>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date">
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="City">
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) =>
                    setForm({ ...form, location: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
            </div>
          )}

          {form.category !== "Transit" && (
            <Field label="Category">
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.filter((c) => c !== "Transit").map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setForm({ ...form, category: c })}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition",
                      form.category === c
                        ? "bg-accent text-white"
                        : "bg-stone-200 text-stone-700",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </Field>
          )}

          {form.category === "Transit" ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Start">
                  <input
                    type="text"
                    value={form.startLocation}
                    onChange={(e) =>
                      setForm({ ...form, startLocation: e.target.value })
                    }
                    className={inputCls}
                    placeholder="e.g. Roma Termini"
                  />
                </Field>
                <Field label="End">
                  <input
                    type="text"
                    value={form.endLocation}
                    onChange={(e) =>
                      setForm({ ...form, endLocation: e.target.value })
                    }
                    className={inputCls}
                    placeholder="e.g. Chiusi station"
                  />
                </Field>
              </div>
              <Field label="Transport">
                <select
                  value={form.transportType}
                  onChange={(e) =>
                    setForm({ ...form, transportType: e.target.value })
                  }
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
                <Field label="Departure">
                  <input
                    type="time"
                    value={form.bookingTime}
                    onChange={(e) =>
                      setForm({ ...form, bookingTime: e.target.value })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="Arrival">
                  <input
                    type="time"
                    value={form.arrivalTime}
                    onChange={(e) =>
                      setForm({ ...form, arrivalTime: e.target.value })
                    }
                    className={inputCls}
                  />
                </Field>
              </div>
              <Field label="Booking ref.">
                <input
                  type="text"
                  value={form.bookingRef}
                  onChange={(e) =>
                    setForm({ ...form, bookingRef: e.target.value })
                  }
                  className={inputCls}
                  placeholder="e.g. FWM2PF"
                />
              </Field>
            </>
          ) : (
            <>
              <Field label="Location / address">
                <LocationAutocomplete
                  value={form.locationLabel}
                  onChange={(value, placeId) =>
                    setForm({ ...form, locationLabel: value, placeId })
                  }
                  cityHint={form.location}
                  placeholder="Used for map lookup"
                  className={inputCls}
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Booking time">
                  <input
                    type="time"
                    value={form.bookingTime}
                    onChange={(e) =>
                      setForm({ ...form, bookingTime: e.target.value })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="Hours">
                  <input
                    type="text"
                    value={form.openingHours}
                    onChange={(e) =>
                      setForm({ ...form, openingHours: e.target.value })
                    }
                    className={inputCls}
                    placeholder="9-18"
                  />
                </Field>
              </div>

              <div className="flex items-center gap-4">
                <Toggle
                  label="Requires ticket"
                  checked={form.requiresTicket}
                  onChange={(v) => setForm({ ...form, requiresTicket: v })}
                />
                {form.requiresTicket && (
                  <Toggle
                    label="Purchased"
                    checked={form.ticketPurchased}
                    onChange={(v) => setForm({ ...form, ticketPurchased: v })}
                  />
                )}
              </div>
            </>
          )}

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

          {save.isError && (
            <p className="text-sm text-rose-600">Could not save</p>
          )}
        </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-stone-200 px-5 py-3">
            {props.mode === "edit" ? (
              <button
                type="button"
                onClick={() => {
                  if (confirm("Delete this activity?")) remove.mutate();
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

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs uppercase tracking-wide text-stone-500">
        {label}
      </span>
      {children}
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-stone-700">
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-5 w-9 rounded-full transition",
          checked ? "bg-accent" : "bg-stone-300",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white transition",
            checked ? "left-[18px]" : "left-0.5",
          )}
        />
      </button>
      {label}
    </label>
  );
}
