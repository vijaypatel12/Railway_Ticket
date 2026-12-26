"use client";

import { useEffect, useState } from "react";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { ArrowRight, CalendarDays, Search, TrainFront, X } from "lucide-react";
import { StationInput } from "./station-input";
import { stationByCode, type Station } from "@/data/stations";
import { CLASS_LABELS, QUOTA_LABELS, todayISO } from "@/lib/format";
import type { Quota, TravelClass } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PRESETS, type Preset } from "./presets";

export interface SearchFormValue {
  from: Station | null;
  to: Station | null;
  date: string;
  class: TravelClass;
  quota: Quota;
  train: string;
}

interface FieldErrors {
  from?: string;
  to?: string;
  date?: string;
  train?: string;
}

const CLASSES: TravelClass[] = ["SL", "3A", "2A", "1A"];
const QUOTAS: Quota[] = ["GN", "LD", "TQ"];

const QUOTA_HINTS: Partial<Record<Quota, string>> = {
  LD: "Ladies quota — a small pooled berth set; at least one passenger in the booking must be female.",
  TQ: "Tatkal opens 10:00 AM (AC classes) / 11:00 AM (SL, 2S) the day before travel — premium fare, no RAC.",
};

function ClassPicker({
  value,
  onChange,
  disabled,
}: {
  value: TravelClass;
  onChange: (c: TravelClass) => void;
  disabled?: boolean;
}) {
  const idx = CLASSES.indexOf(value);
  return (
    <div
      role="radiogroup"
      aria-label="Travel class"
      className="grid grid-cols-4 gap-1 rounded-xl bg-secondary/70 p-1"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          const dir = e.key === "ArrowRight" ? 1 : -1;
          onChange(CLASSES[(idx + dir + CLASSES.length) % CLASSES.length]);
        }
      }}
    >
      {CLASSES.map((c) => {
        const active = c === value;
        return (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(c)}
            className={cn(
              "relative rounded-lg px-2 py-2 transition-colors",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              disabled && "cursor-not-allowed opacity-60"
            )}
          >
            {active && (
              <motion.span
                layoutId="class-pill"
                className="absolute inset-0 rounded-lg bg-card shadow-sm ring-1 ring-border"
                transition={{ type: "spring", stiffness: 320, damping: 28 }}
              />
            )}
            <span className="relative z-10 flex flex-col items-center leading-tight">
              <span className="font-mono text-[13px] font-semibold">{CLASS_LABELS[c].short}</span>
              <span className="hidden text-[10px] text-muted-foreground sm:block">{CLASS_LABELS[c].long}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function QuotaPicker({
  value,
  onChange,
  disabled,
}: {
  value: Quota;
  onChange: (q: Quota) => void;
  disabled?: boolean;
}) {
  const idx = QUOTAS.indexOf(value);
  return (
    <div
      role="radiogroup"
      aria-label="Booking quota"
      aria-labelledby="quota-label"
      className="grid grid-cols-3 gap-1 rounded-xl bg-secondary/70 p-1"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          const dir = e.key === "ArrowRight" ? 1 : -1;
          onChange(QUOTAS[(idx + dir + QUOTAS.length) % QUOTAS.length]);
        }
      }}
    >
      {QUOTAS.map((q) => {
        const active = q === value;
        return (
          <button
            key={q}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(q)}
            className={cn(
              "relative rounded-lg px-2 py-2 transition-colors",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              disabled && "cursor-not-allowed opacity-60"
            )}
          >
            {active && (
              <motion.span
                layoutId="quota-pill"
                className="absolute inset-0 rounded-lg bg-card shadow-sm ring-1 ring-border"
                transition={{ type: "spring", stiffness: 320, damping: 28 }}
              />
            )}
            <span className="relative z-10 flex flex-col items-center leading-tight">
              <span className="font-mono text-[13px] font-semibold">{QUOTA_LABELS[q].short}</span>
              <span className="hidden text-[10px] text-muted-foreground sm:block">{QUOTA_LABELS[q].long}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function SearchPanel({
  value,
  onChange,
  onSubmit,
  onPreset,
  running,
  onCancel,
}: {
  value: SearchFormValue;
  onChange: (patch: Partial<SearchFormValue>) => void;
  onSubmit: () => void;
  onPreset: (preset: Preset) => void;
  running: boolean;
  onCancel: () => void;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [swapDeg, setSwapDeg] = useState(0);
  const [minDate, setMinDate] = useState("0000-01-01");
  const controls = useAnimationControls();
  const reduced = useReducedMotion();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only min date (avoids SSR midnight mismatch)
    setMinDate(todayISO());
  }, []);

  const swap = () => {
    onChange({ from: value.to, to: value.from });
    setSwapDeg((d) => d + 180);
  };

  const validate = (): FieldErrors => {
    const e: FieldErrors = {};
    if (!value.from) e.from = "Pick a station from the list";
    if (!value.to) e.to = "Pick a station from the list";
    if (value.from && value.to && value.from.code === value.to.code) {
      e.from = "Origin and destination must differ";
      e.to = "Origin and destination must differ";
    }
    if (!value.date) e.date = "Pick a travel date";
    else if (value.date < todayISO()) e.date = "Travel date cannot be in the past";
    if (value.train && !/^\d{1,5}$/.test(value.train.trim())) e.train = "Train number is up to 5 digits, e.g. 12138";
    return e;
  };

  const submit = () => {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) {
      if (!reduced) void controls.start({ x: [0, -10, 10, -6, 6, 0] }, { duration: 0.45 });
      return;
    }
    onSubmit();
  };

  return (
    <motion.div
      animate={controls}
      className="relative z-10 mx-auto w-full max-w-2xl rounded-[22px] border border-border/70 bg-card/85 p-4 shadow-lift backdrop-blur-xl sm:p-6"
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-start sm:gap-2">
        <StationInput
          label="From"
          station={value.from}
          invalid={!!errors.from}
          disabled={running}
          onSelect={(s) => {
            onChange({ from: s });
            setErrors((er) => ({ ...er, from: undefined }));
          }}
        />
        <div className="flex items-center justify-center sm:pt-7">
          <motion.button
            type="button"
            onClick={swap}
            animate={{ rotate: swapDeg }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            disabled={running}
            aria-label="Swap From and To stations"
            className="grid size-10 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground hover:ring-2 hover:ring-ring/40 disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 4v13m0 0-3-3m3 3 3-3" />
              <path d="M17 20V7m0 0 3 3m-3-3-3 3" />
            </svg>
          </motion.button>
        </div>
        <StationInput
          label="To"
          station={value.to}
          invalid={!!errors.to}
          disabled={running}
          onSelect={(s) => {
            onChange({ to: s });
            setErrors((er) => ({ ...er, to: undefined }));
          }}
        />
      </div>
      {(errors.from || errors.to) && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
          {errors.from ?? errors.to}
        </p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-[190px_1fr]">
        <div>
          <label htmlFor="travel-date" className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
            Date
          </label>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70" aria-hidden="true" />
            <input
              id="travel-date"
              type="date"
              value={value.date}
              min={minDate}
              disabled={running}
              onChange={(e) => {
                onChange({ date: e.target.value });
                setErrors((er) => ({ ...er, date: undefined }));
              }}
              aria-invalid={!!errors.date}
              className={cn(
                "h-11 w-full rounded-xl border bg-card pl-10 pr-3 text-sm font-medium",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                errors.date ? "border-danger/60" : "border-input hover:border-foreground/25",
                running && "opacity-60"
              )}
            />
          </div>
          {errors.date && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {errors.date}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="train-filter" className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
            Train <span className="font-normal normal-case tracking-normal text-muted-foreground/70">(optional filter)</span>
          </label>
          <div className="relative">
            <TrainFront className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70" aria-hidden="true" />
            <input
              id="train-filter"
              type="text"
              inputMode="numeric"
              value={value.train}
              disabled={running}
              placeholder="e.g. 12138"
              onChange={(e) => {
                onChange({ train: e.target.value.replace(/[^\d]/g, "").slice(0, 5) });
                setErrors((er) => ({ ...er, train: undefined }));
              }}
              aria-invalid={!!errors.train}
              className={cn(
                "h-11 w-full rounded-xl border bg-card pl-10 pr-9 font-mono text-sm font-medium placeholder:font-sans placeholder:text-muted-foreground/60",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                errors.train ? "border-danger/60" : "border-input hover:border-foreground/25",
                running && "opacity-60"
              )}
            />
            {value.train && !running && (
              <button
                type="button"
                onClick={() => onChange({ train: "" })}
                aria-label="Clear train filter"
                className="absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground/70 transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          {errors.train && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {errors.train}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3">
        <span className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground" id="class-label">
          Class
        </span>
        <ClassPicker value={value.class} onChange={(c) => onChange({ class: c })} disabled={running} />
      </div>

      <div className="mt-3">
        <span className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground" id="quota-label">
          Quota
        </span>
        <QuotaPicker value={value.quota} onChange={(q) => onChange({ quota: q })} disabled={running} />
        {QUOTA_HINTS[value.quota] && (
          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{QUOTA_HINTS[value.quota]}</p>
        )}
      </div>

      <div className="mt-4 flex gap-2.5">
        <motion.button
          type="button"
          onClick={submit}
          disabled={running}
          whileTap={running || reduced ? undefined : { scale: 0.98 }}
          className={cn(
            "relative flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground",
            "shadow-[0_10px_24px_-10px_var(--primary)] transition-[filter,opacity] hover:brightness-110",
            running && "cursor-progress opacity-90"
          )}
        >
          {running ? (
            <>
              <span className="size-4 animate-spin rounded-full border-2 border-primary-foreground/40 border-t-primary-foreground" aria-hidden="true" />
              Agent running…
            </>
          ) : (
            <>
              <Search className="size-4.5" aria-hidden="true" />
              Find split options
            </>
          )}
        </motion.button>
        {running && (
          <button
            type="button"
            onClick={onCancel}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Cancel search"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-4">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Try a scenario
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={running}
              onClick={() => onPreset(p)}
              className="group flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-[13px] font-medium text-foreground/90 transition-all hover:border-primary/40 hover:bg-accent/60 disabled:opacity-50"
            >
              <span>{p.label}</span>
              {p.tag ? (
                <span className="rounded-full bg-warning/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning">
                  {p.tag}
                </span>
              ) : (
                <ArrowRight className="size-3.5 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export function presetToForm(
  preset: Preset,
  fallbackDate: string,
  fallbackClass: TravelClass,
  fallbackQuota: Quota
): SearchFormValue {
  return {
    from: stationByCode(preset.from) ?? null,
    to: stationByCode(preset.to) ?? null,
    date: fallbackDate,
    class: fallbackClass,
    quota: fallbackQuota,
    train: preset.train ?? "",
  };
}
