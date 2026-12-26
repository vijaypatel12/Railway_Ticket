"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { DirectCard } from "./direct-card";
import { SplitCard } from "./split-card";
import { NoSplitState } from "./no-split-state";
import { stationByCode } from "@/data/stations";
import { CLASS_LABELS, fmtDate, quotaLabel } from "@/lib/format";
import type { SearchParams, SplitOption } from "@/lib/types";
import type { SplitSearch } from "./use-split-search";
import { cn } from "@/lib/utils";

type SortKey = "cheapest" | "shortest-switch" | "most-confirmed";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "cheapest", label: "Cheapest" },
  { key: "shortest-switch", label: "Shortest switch gap" },
  { key: "most-confirmed", label: "Most confirmed" },
];

const RANK: Record<string, number> = { CNF: 0, RAC: 1, WL: 2, REGRET: 3 };

function sortSplits(splits: SplitOption[], key: SortKey): SplitOption[] {
  const arr = [...splits];
  switch (key) {
    case "cheapest":
      return arr.sort((a, b) => a.totalFare - b.totalFare || a.junction.haltMin - b.junction.haltMin);
    case "shortest-switch":
      return arr.sort((a, b) => a.junction.haltMin - b.junction.haltMin || a.totalFare - b.totalFare);
    case "most-confirmed":
      return arr.sort((a, b) => {
        const ra = Math.max(RANK[a.legs[0].status], RANK[a.legs[1].status]);
        const rb = Math.max(RANK[b.legs[0].status], RANK[b.legs[1].status]);
        return ra - rb || a.totalFare - b.totalFare;
      });
  }
}

export function ResultsSection({
  search,
  onOpenSplit,
  onRerun,
}: {
  search: SplitSearch;
  onOpenSplit: (split: SplitOption) => void;
  onRerun: (params: SearchParams) => void;
}) {
  const result = search.result;
  const params = search.params;
  const [sort, setSort] = useState<SortKey>("cheapest");

  const sorted = useMemo(
    () => (result ? sortSplits(result.splits, sort) : []),
    [result, sort]
  );

  if (!result || !params) return null;

  const directAvailable = result.direct.status === "CNF";

  const fromName = stationByCode(params.from)?.name ?? params.from;
  const toName = stationByCode(params.to)?.name ?? params.to;

  return (
    <section aria-label="Search results" className="mx-auto w-full max-w-6xl">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 26 }}
        className="mb-4 flex flex-wrap items-end justify-between gap-2"
      >
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight sm:text-xl">
            {fromName} <span className="text-muted-foreground">→</span> {toName}
          </h2>
          <p className="text-[13px] text-muted-foreground">
            {fmtDate(params.date)} · {CLASS_LABELS[params.class].long} ({params.class}) · {quotaLabel(params.quota).long} ({quotaLabel(params.quota).short}) quota
            {params.quota === "LD" && <span> · ladies quota reads the general pool</span>}
            {params.train && <span className="font-mono"> · train {params.train}</span>}
          </p>
        </div>
        <p className="text-[11.5px] text-muted-foreground">
          {result.stats.dataSource === "live"
            ? "Live IRCTC availability"
            : result.stats.dataSource === "mixed"
              ? "Mixed live + sandbox availability"
              : "Sandbox availability"}{" "}
          — re-check on IRCTC before booking
        </p>
      </motion.div>

      <AnimatePresence>
        {directAvailable && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-5 flex items-start gap-3 rounded-[18px] border border-success/40 bg-success/8 p-4"
            role="status"
          >
            <Sparkles className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
            <div>
              <p className="text-[14.5px] font-semibold text-success">Direct is available — book direct, no split needed.</p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">
                The {params.class} {quotaLabel(params.quota).short} quota on {result.direct.trainNo} is open right now. A split only earns
                its keep when the direct ticket is waitlisted — today it isn&apos;t.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)]">
        <div className="xl:sticky xl:top-20">
          <DirectCard direct={result.direct} params={params} available={directAvailable} delay={0.05} />
          <p className="mt-3 hidden px-1 text-[11.5px] leading-relaxed text-muted-foreground xl:block">
            The agent always checks the direct ticket first — splits only matter when this one is
            waitlisted or closed.
          </p>
        </div>

        <div>
          {sorted.length > 1 && (
            <div
              role="radiogroup"
              aria-label="Sort split options"
              className="mb-4 flex flex-wrap gap-1.5"
            >
              {SORTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  role="radio"
                  aria-checked={sort === s.key}
                  onClick={() => setSort(s.key)}
                  className={cn(
                    "relative rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors",
                    sort === s.key
                      ? "border-border bg-card text-foreground shadow-sm"
                      : "border-border/50 bg-transparent text-muted-foreground hover:border-border hover:text-foreground"
                  )}
                >
                  {sort === s.key && (
                    <motion.span
                      layoutId="sort-pill"
                      className="absolute inset-0 rounded-full border border-border bg-card shadow-sm"
                      transition={{ type: "spring", stiffness: 320, damping: 28 }}
                    />
                  )}
                  <span className="relative z-10">{s.label}</span>
                </button>
              ))}
            </div>
          )}

          {sorted.length > 0 ? (
            <div className="space-y-5">
              {sorted.map((split, i) => (
                <SplitCard
                  key={`${split.junction.code}-${split.trainNo}`}
                  split={split}
                  direct={result.direct}
                  params={params}
                  onOpen={() => onOpenSplit(split)}
                  delay={0.1 + i * 0.08}
                />
              ))}
            </div>
          ) : (
            <NoSplitState search={search} onRerun={onRerun} />
          )}
        </div>
      </div>
    </section>
  );
}
