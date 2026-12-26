"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { registerStations, searchStations, type Station } from "@/data/stations";
import { cn } from "@/lib/utils";
import { useStationCatalog } from "./use-station-catalog";

export function StationInput({
  label,
  station,
  onSelect,
  disabled,
  invalid,
}: {
  label: string;
  station: Station | null;
  onSelect: (s: Station | null) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const id = useId();
  const listboxId = `${id}-listbox`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [liveResults, setLiveResults] = useState<Station[]>([]);

  /* the backend's full station catalog; the curated list until it lands */
  const catalog = useStationCatalog();

  /* Live RailRadar station search when typing >= 2 chars */
  useEffect(() => {
    const q = text.trim();
    if (!open || q.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      fetch(`/api/stations/search?q=${encodeURIComponent(q)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((json: { stations?: Station[] } | null) => {
          if (cancelled || !json?.stations?.length) return;
          registerStations(json.stations);
          setLiveResults(json.stations);
        })
        .catch(() => {
          /* keep local catalog fallback silently */
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text, open]);

  const stationLabelStr = station ? `${station.name} (${station.code})` : "";
  /* while focused the user is typing; otherwise mirror the selected station */
  const display = focused || open ? text || stationLabelStr : stationLabelStr || text;
  const options = useMemo(() => {
    const local = searchStations(focused || open ? text : "", 7, catalog);
    if (!open || text.trim().length < 2 || liveResults.length === 0) return local;
    const merged: Station[] = [];
    const seen = new Set<string>();
    for (const s of [...liveResults, ...local]) {
      const code = s.code.toUpperCase();
      if (seen.has(code)) continue;
      seen.add(code);
      merged.push(s);
      if (merged.length >= 9) break;
    }
    return merged;
  }, [focused, open, text, catalog, liveResults]);

  const select = (s: Station, refocus = true) => {
    onSelect(s);
    setText(`${s.name} (${s.code})`);
    setOpen(false);
    if (refocus) inputRef.current?.focus();
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (open || options.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setOpen(true);
        setActive((a) => Math.min(a + 1, options.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((a) => Math.max(a - 1, 0));
      } else if (e.key === "Enter" && open) {
        e.preventDefault();
        const s = options[active];
        if (s) select(s);
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
      }
    }
  };

  const onBlur = () => {
    setFocused(false);
    setOpen(false);
    // Auto-resolve on blur: pick the top match for what was typed.
    if (text.trim() && options.length > 0 && options[0]) {
      const top = options[0];
      const typed = text.trim().toLowerCase();
      if (typed === top.name.toLowerCase() || typed === top.code.toLowerCase()) {
        select(top, false);
        return;
      }
    }
    if (text.trim() === "") {
      onSelect(null);
      return;
    }
    // revert to the current selection's label (or clear when nothing matches)
    if (station) {
      setText("");
    } else {
      setText("");
      onSelect(null);
    }
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70" aria-hidden="true" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={open && options[active] ? `${listboxId}-opt-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={display}
          placeholder={label === "From" ? "e.g. Bhopal Jn (BPL)" : "e.g. Mumbai CSMT (CSMT)"}
          onChange={(e) => {
            setText(e.target.value);
            onSelect(null);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => {
            setFocused(true);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
          className={cn(
            "h-11 w-full rounded-xl border bg-card pl-10 pr-9 text-sm font-medium text-foreground placeholder:text-muted-foreground/75 placeholder:font-normal",
            "transition-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            invalid ? "border-danger/60" : "border-input hover:border-foreground/25",
            disabled && "opacity-60"
          )}
        />
        <ChevronDown
          className={cn(
            "pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60 transition-transform",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </div>

      <AnimatePresence>
        {open && options.length > 0 && (
          <motion.ul
            id={listboxId}
            role="listbox"
            aria-label={`${label} station options`}
            initial={{ opacity: 0, y: -6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="scroll-thin absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-lift"
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.map((s, i) => (
              <li
                key={s.code}
                id={`${listboxId}-opt-${i}`}
                role="option"
                aria-selected={station?.code === s.code}
                onMouseEnter={() => setActive(i)}
                onClick={() => select(s)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm",
                  i === active ? "bg-accent text-accent-foreground" : "text-foreground"
                )}
              >
                <span className="min-w-0 truncate">
                  <span className="font-medium">{s.name}</span>
                  {s.state && <span className="ml-2 hidden text-xs text-muted-foreground sm:inline">{s.state}</span>}
                </span>
                <span className="shrink-0 rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-secondary-foreground">
                  {s.code}
                </span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
