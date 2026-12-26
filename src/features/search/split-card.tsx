"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeftRight, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  fmtDuration,
  fmtRupees,
  fmtTimeWithDay,
  legDurationMin,
  splitDurationMin,
  quotaLabel,
} from "@/lib/format";
import { StatusBadge } from "./status-badge";
import type { DirectOption, SearchParams, SplitOption } from "@/lib/types";

/* Mini timeline: BPL ---- NK ---- CSMT, draws itself on first view. */
function MiniTimeline({ split }: { split: SplitOption }) {
  const [l1, l2] = split.legs;
  const reduced = useReducedMotion();
  const y = 30;

  return (
    <svg viewBox="0 0 320 74" className="mt-4 w-full" role="img" aria-label={`Timeline ${l1.from} to ${l1.to} to ${l2.to}`}>
      <motion.path
        d={`M 20 ${y} L 300 ${y}`}
        fill="none"
        className="stroke-success"
        strokeWidth="2.5"
        strokeLinecap="round"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: "easeOut", delay: 0.15 }}
      />

      {[
        { x: 14, anchor: "start" as const, overrideDark: true, code: l1.from, time: fmtTimeWithDay(l1.departTime, l1.departDayOffset), r: 5 },
        { x: 160, anchor: "middle" as const, overrideDark: false, code: l1.to, time: `${l1.arriveTime}${l1.arriveDayOffset ? ` +${l1.arriveDayOffset}` : ""}`, r: 6.5 },
        { x: 306, anchor: "end" as const, overrideDark: true, code: l2.to, time: fmtTimeWithDay(l2.arriveTime, l2.arriveDayOffset), r: 5 },
      ].map((n) => (
        <g key={n.code + n.x}>
          <circle
            cx={n.x}
            cy={y}
            r={n.r}
            className={n.overrideDark ? "fill-ink dark:fill-foreground" : "fill-warning"}
          />
          <text x={n.x} y={y - 12} textAnchor={n.anchor} className="fill-foreground font-mono text-[11px] font-semibold">
            {n.code}
          </text>
          <text x={n.x} y={y + 22} textAnchor={n.anchor} className="fill-muted-foreground font-mono text-[10px]">
            {n.time}
          </text>
        </g>
      ))}

      <text x="90" y={y - 12} textAnchor="middle" className="fill-muted-foreground font-mono text-[9.5px]">
        {fmtDuration(legDurationMin(l1))}
      </text>
      <text x="230" y={y - 12} textAnchor="middle" className="fill-muted-foreground font-mono text-[9.5px]">
        {fmtDuration(legDurationMin(l2))}
      </text>
      <text x="160" y={y + 36} textAnchor="middle" className="fill-warning font-mono text-[9.5px] font-semibold">
        {split.junction.haltMin}m halt
      </text>
    </svg>
  );
}

export function SplitCard({
  split,
  direct,
  params,
  onOpen,
  delay = 0,
}: {
  split: SplitOption;
  direct: DirectOption;
  params: SearchParams;
  onOpen: () => void;
  delay?: number;
}) {
  const [l1, l2] = split.legs;
  const premium = split.totalFare - direct.fare;

  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: "spring", stiffness: 240, damping: 26, delay }}
      onClick={onOpen}
      className="glow-success block w-full rounded-[22px] border border-success/35 bg-card/90 p-4 text-left backdrop-blur-xl sm:p-5"
      aria-label={`Split option via ${split.junction.name}: ${split.trainName}, legs ${l1.from} to ${l1.to} and ${l2.from} to ${l2.to}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-success/40 bg-success/12 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-success">
          <ArrowLeftRight className="size-3" aria-hidden="true" />
          Same train · 0 train changes
        </span>
        <span className="font-mono text-xs text-muted-foreground">
          {split.trainNo} · {split.trainName}
        </span>
      </div>

      <MiniTimeline split={split} />

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-secondary/40 px-2 py-1 font-mono text-[11px] text-muted-foreground">
          Leg 1 {l1.from}→{l1.to}
          <StatusBadge status={l1.status} count={l1.count} size="sm" />
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-secondary/40 px-2 py-1 font-mono text-[11px] text-muted-foreground">
          Leg 2 {l2.from}→{l2.to}
          <StatusBadge status={l2.status} count={l2.count} size="sm" />
        </span>
      </div>

      <p className="mt-3 flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/8 px-3 py-2.5 text-[12.5px] leading-snug text-foreground/90">
        <ArrowLeftRight className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
        <span>
          <span className="font-semibold">Switch berth at {split.junction.name}</span> — {split.junction.haltMin} min
          halt. Stay on the same train; your luggage moves with you.
        </span>
      </p>

      <div className="mt-3.5 flex flex-wrap items-end justify-between gap-3 border-t border-border/60 pt-3.5">
        <div>
          <p className="font-mono text-lg font-semibold text-foreground">
            {fmtRupees(split.totalFare)}
            <span className="ml-2 text-[11px] font-normal text-muted-foreground">
              total {params.class} · {quotaLabel(params.quota).short}
            </span>
          </p>
          <p className={cn("text-[11.5px] font-medium", premium > 0 ? "text-muted-foreground" : "text-success")}>
            {premium > 0
              ? `+${fmtRupees(premium).slice(1)} vs direct (${fmtRupees(direct.fare)})`
              : `${fmtRupees(Math.abs(premium))} cheaper than direct`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-[11px] font-semibold text-secondary-foreground">
            {fmtDuration(splitDurationMin(split))}
          </span>
          <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-success">
            View details
            <ChevronRight className="size-4" aria-hidden="true" />
          </span>
        </div>
      </div>
    </motion.button>
  );
}
