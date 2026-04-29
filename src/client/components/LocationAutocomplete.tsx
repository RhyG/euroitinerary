import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PlaceSuggestion } from "@shared/types";
import { api } from "../lib/api";

interface Props {
  value: string;
  onChange: (value: string, placeId: string | null) => void;
  cityHint: string;
  placeholder?: string;
  className?: string;
}

interface Coords {
  top: number;
  left: number;
  width: number;
}

export function LocationAutocomplete({
  value,
  onChange,
  cityHint,
  placeholder,
  className,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [committed, setCommitted] = useState(value);
  const [coords, setCoords] = useState<Coords | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    if (!open) {
      setSuggestions([]);
      return;
    }
    const trimmed = value.trim();
    if (trimmed.length < 2 || trimmed === committed.trim()) {
      setSuggestions([]);
      return;
    }
    const seq = ++seqRef.current;
    const t = setTimeout(async () => {
      try {
        const { suggestions } = await api.placesAutocomplete(trimmed, cityHint);
        if (seq === seqRef.current) setSuggestions(suggestions);
      } catch {
        if (seq === seqRef.current) setSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [value, cityHint, open, committed]);

  useEffect(() => {
    if (!open || suggestions.length === 0) return;
    function update() {
      const rect = inputRef.current?.getBoundingClientRect();
      if (!rect) return;
      setCoords({ top: rect.bottom + 4, left: rect.left, width: rect.width });
    }
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open, suggestions.length]);

  function handleSelect(s: PlaceSuggestion) {
    setCommitted(s.primaryText);
    setSuggestions([]);
    setOpen(false);
    onChange(s.primaryText, s.placeId);
    inputRef.current?.blur();
  }

  return (
    <>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value, null)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        className={className}
      />
      {open &&
        suggestions.length > 0 &&
        coords &&
        createPortal(
          <ul
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
            className="z-[60] max-h-64 overflow-y-auto rounded-xl border border-stone-200 bg-white shadow-lg"
          >
            {suggestions.map((s) => (
              <li key={s.placeId}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(s)}
                  className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left hover:bg-stone-50"
                >
                  <span className="text-sm font-medium text-stone-900">
                    {s.primaryText}
                  </span>
                  {s.secondaryText && (
                    <span className="text-xs text-stone-500">
                      {s.secondaryText}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  );
}
