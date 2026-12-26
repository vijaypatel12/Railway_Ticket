"use client";

import { motion } from "framer-motion";
import { CalendarPlus, MapPin, RouteOff } from "lucide-react";
import { addDaysISO, fmtDate } from "@/lib/format";
import type { SearchParams } from "@/lib/types";
import type { SplitSearch } from "./use-split-search";

/* Friendly, designed empty-result state: why no split, and what to try next. */
export function NoSplitState({ search, onRerun }: { search: SplitSearch; onRerun: (params: SearchParams) => void }) {
  const result = search.result;
  const params = search.params;
  if (!result || !params) return null;

  const dates = result.alternatives?.dates ?? [
    addDaysISO(params.date, 1),
    addDaysISO(params.date, 2),
    addDaysISO(params.date, 3),
  ];
  const nearby = result.alternatives?.nearby ?? [];

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 220, damping: 26 }}
      aria-label="No split found"
      className="rounded-[22px] border border-border/70 bg-card/80 p-6 text-center shadow-lift backdrop-blur-xl sm:p-8"
    >
      <div className="mx-auto mb-5 w-max">
        <svg viewBox="0 0 120 64" className="w-40" aria-hidden="true">
          <path d="M 12 44 C 34 44, 46 30, 60 30" fill="none" className="stroke-muted-foreground/45" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 10" />
          <path d="M 60 30 C 76 30, 84 18, 108 18" fill="none" className="stroke-muted-foreground/30" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 10" />
          <circle cx="12" cy="44" r="5" className="fill-ink dark:fill-foreground" />
          <circle cx="60" cy="30" r="5" className="fill-muted-foreground/60" />
          <circle cx="108" cy="18" r="5" className="fill-ink dark:fill-foreground" />
          <g className="stroke-danger" strokeWidth="2.5" strokeLinecap="round" fill="none">
            <path d="M 52 46 L 68 62" />
            <path d="M 68 46 L 52 62" />
          </g>
        </svg>
      </div>

      <h3 className="font-display text-lg font-semibold tracking-tight">No split found — here&apos;s why</h3>
      <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
        {result.reason ?? "No quota junction on this route has bookable seats for this date."}
      </p>
      <p className="mx-auto mt-1 font-mono text-[11px] text-muted-foreground/70">
        {result.stats.naiveCalls} stops indexed · {result.stats.liveCalls} live call
        {result.stats.liveCalls === 1 ? "" : "s"} · direct shows {result.direct.status}
      </p>

      <div className="mt-6 grid gap-4 text-left sm:grid-cols-2">
        <div className="rounded-xl border border-border/60 bg-secondary/30 p-4">
          <p className="flex items-center gap-2 text-[13px] font-semibold">
            <CalendarPlus className="size-4 text-primary" aria-hidden="true" />
            Nearby dates
          </p>
          <p className="mb-3 mt-1 text-[11.5px] text-muted-foreground">
            Quota pools reset daily — the same run is often splittable a day or two out.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {dates.slice(0, 3).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onRerun({ ...params, date: d })}
                className="rounded-full border border-border bg-card px-3 py-1.5 font-mono text-[11.5px] font-medium transition-colors hover:border-primary/45 hover:bg-accent/50"
              >
                {fmtDate(d)}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border/60 bg-secondary/30 p-4">
          <p className="flex items-center gap-2 text-[13px] font-semibold">
            <MapPin className="size-4 text-primary" aria-hidden="true" />
            Adjacent stations
          </p>
          <p className="mb-3 mt-1 text-[11.5px] text-muted-foreground">
            Shift your boarding or alighting point by one halt.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {nearby.length > 0 ? (
              nearby.map((n) => (
                <button
                  key={n.code}
                  type="button"
                  title={n.note}
                  onClick={() => onRerun({ ...params, [n.replace]: n.code })}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-[11.5px] font-medium transition-colors hover:border-primary/45 hover:bg-accent/50"
                >
                  {n.name} <span className="font-mono">({n.code})</span>
                </button>
              ))
            ) : (
              <span className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground/80">
                <RouteOff className="size-3.5" aria-hidden="true" />
                No adjacent quota station on this run
              </span>
            )}
          </div>
        </div>
      </div>

      <p className="mt-6 text-[11.5px] leading-relaxed text-muted-foreground/80">
        The direct ticket shows {result.direct.status} — if it stays closed, consider Tatkal (opens 10:00 the day
        before) or an alternate train on the same route.
      </p>
    </motion.section>
  );
}
