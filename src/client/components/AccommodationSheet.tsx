import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2, X } from "lucide-react";
import type {
  Accommodation,
  AccommodationUpsert,
} from "@shared/types";
import { api } from "../lib/api";
import { cn } from "../lib/cn";
import { LocationAutocomplete } from "./LocationAutocomplete";

interface Props {
  location: string;
  accommodation: Accommodation | null;
  onClose: () => void;
}

interface FormState {
  name: string;
  address: string;
  placeId: string | null;
  link: string;
  notes: string;
}

function fromAccommodation(a: Accommodation | null): FormState {
  return {
    name: a?.name ?? "",
    address: a?.address ?? "",
    placeId: a?.placeId ?? null,
    link: a?.link ?? "",
    notes: a?.notes ?? "",
  };
}

function toPayload(f: FormState): AccommodationUpsert {
  return {
    name: f.name.trim(),
    address: f.address.trim() || null,
    placeId: f.placeId,
    link: f.link.trim() || undefined,
    notes: f.notes.trim() || null,
  };
}

export function AccommodationSheet({
  location,
  accommodation,
  onClose,
}: Props) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() =>
    fromAccommodation(accommodation),
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = useMutation({
    mutationFn: () => api.upsertAccommodation(location, toPayload(form)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accommodations"] });
      onClose();
    },
  });

  const remove = useMutation({
    mutationFn: () => api.deleteAccommodation(location),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accommodations"] });
      onClose();
    },
  });

  const canSave = form.name.trim().length > 0;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-stone-200 bg-shore sm:max-h-[85dvh] sm:max-w-lg sm:rounded-3xl sm:border">
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200 px-5 py-3">
          <div>
            <h2 className="text-lg font-semibold text-stone-900">
              {accommodation ? "Edit accommodation" : "Add accommodation"}
            </h2>
            <p className="text-xs text-stone-500">{location}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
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
            <Field label="Name">
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                autoFocus={!accommodation}
                placeholder="e.g. Hotel Quirinale"
                className={inputCls}
              />
            </Field>

            <Field label="Address">
              <LocationAutocomplete
                value={form.address}
                onChange={(value, placeId) =>
                  setForm({ ...form, address: value, placeId })
                }
                cityHint={location}
                placeholder="Used for map lookup"
                className={inputCls}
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

            {save.isError && (
              <p className="text-sm text-rose-600">Could not save</p>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-stone-200 px-5 py-3">
            {accommodation ? (
              <button
                type="button"
                onClick={() => {
                  if (confirm("Delete this accommodation?")) remove.mutate();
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
