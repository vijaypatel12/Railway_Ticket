"use client";

import { motion } from "framer-motion";
import {
  ArrowLeftRight,
  CalendarCheck2,
  ChevronRight,
  Clock3,
  FileSpreadsheet,
  Sparkles,
  TrainFront,
  UtensilsCrossed,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDuration, fmtRupees } from "@/lib/format";
import { CHART_TYPE_LABELS, DAY_LETTERS } from "@/lib/rail-rules";
import type { ClassFareDetail, TrainSearchEntry } from "@/lib/train-catalog";

function shortStatusText(status: string, count?: number, rawStatus?: string): string {
  if (rawStatus && rawStatus !== "Check Live" && rawStatus !== "Tap for Live" && rawStatus !== "No Train") {
    if (rawStatus.length <= 16) return rawStatus.replace("AVAILABLE - ", "AVL ");
    if (rawStatus.toUpperCase().includes("DEPARTED")) return "DEPARTED";
    return rawStatus.slice(0, 14);
  }
  switch (status) {
    case "CNF":
      return count != null ? `AVL ${count}` : rawStatus === "Tap for Live" ? "Live →" : "AVL";
    case "RAC":
      return count != null ? `RAC ${count}` : "RAC";
    case "WL":
      return count != null ? `WL ${count}` : "WL";
    case "REGRET":
      return "REGRET";
    case "NOT_RUN":
      return "—";
    default:
      return status;
  }
}

function statusPillClasses(status: string, runs: boolean): string {
  if (!runs || status === "REGRET") {
    return "border-border bg-muted/60 text-muted-foreground";
  }
  switch (status) {
    case "CNF":
      return "border-success/30 bg-success/10 text-success";
    case "RAC":
      return "border-warning/35 bg-warning/10 text-warning";
    case "WL":
      return "border-danger/30 bg-danger/10 text-danger";
    default:
      return "border-border bg-muted text-muted-foreground";
  }
}

function classCardBorder(cls: ClassFareDetail, runs: boolean): string {
  if (!runs || cls.status === "REGRET") {
    return "border-border/60 bg-secondary/25 hover:border-border";
  }
  switch (cls.status) {
    case "CNF":
      return "border-success/30 bg-success/[0.04] hover:border-success/60 hover:bg-success/[0.08]";
    case "RAC":
      return "border-warning/35 bg-warning/[0.04] hover:border-warning/60 hover:bg-warning/[0.08]";
    case "WL":
      return "border-danger/25 bg-danger/[0.03] hover:border-danger/55 hover:bg-danger/[0.07]";
    default:
      return "border-border/70 bg-card hover:border-primary/40";
  }
}

export function TrainCard({
  train,
  selectedDayName,
  onSelectClass,
  onSelectDate,
  onOpenDetails,
  onBook,
  onCheckSplit,
  index = 0,
}: {
  train: TrainSearchEntry;
  selectedDayName: string;
  onSelectClass: (train: TrainSearchEntry, cls: ClassFareDetail) => void;
  onSelectDate: (isoDate: string) => void;
  onOpenDetails: (train: TrainSearchEntry, initialTab?: "fare" | "chart" | "route" | "rules") => void;
  onBook?: (train: TrainSearchEntry) => void;
  onCheckSplit?: (train: TrainSearchEntry) => void;
  index?: number;
}) {
  const chartMeta = CHART_TYPE_LABELS[train.chart.type];
  const running = train.runsOnSelectedDate;
  const hrs = Math.floor(train.durationMin / 60);
  const mins = train.durationMin % 60;
  const durationReadable =
    hrs > 0 ? `${hrs} hr${hrs > 1 ? "s" : ""} ${mins} min${mins === 1 ? "" : "s"}` : `${mins} mins`;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.04, 0.28) }}
      className={cn(
        "overflow-hidden rounded-[20px] border bg-card shadow-lift transition-colors",
        running ? "border-border/80" : "border-border/60 opacity-90"
      )}
    >
      {/* Top header: Train ID + Name + Type + Status badge */}
      <div className="p-4 pb-3 sm:p-5 sm:pb-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className={cn(
                "shrink-0 rounded-md px-2 py-0.5 font-mono text-[13px] font-bold tracking-wide",
                running
                  ? "bg-[#dceaff] text-[#114b9e] dark:bg-sky-500/20 dark:text-sky-300"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {train.trainNo}
            </span>
            <h3 className="truncate font-display text-[17px] font-semibold leading-tight tracking-tight text-foreground sm:text-[18px]">
              {train.trainName}
            </h3>
            <span className="rounded-full border border-border/80 bg-secondary/60 px-2 py-0.5 text-[10.5px] font-semibold text-secondary-foreground">
              {train.type}
            </span>
            {train.dataSource === "live" && (
              <span className="inline-flex items-center gap-1 rounded-full border border-success/35 bg-success/10 px-2 py-0.5 text-[10px] font-bold text-success">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                LIVE IRCTC
              </span>
            )}
            {train.dataSource === "mixed" && (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                <span className="size-1.5 rounded-full bg-sky-500" aria-hidden="true" />
                LIVE SCHED
              </span>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {train.chart.dynamicPricing && (
              <span className="rounded-full border border-warning/35 bg-warning/10 px-2 py-0.5 text-[10.5px] font-semibold text-warning">
                Flexi Fare
              </span>
            )}
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                running
                  ? "border-success/35 bg-success/10 text-success"
                  : "border-border bg-muted text-muted-foreground"
              )}
            >
              {running ? `Running on ${selectedDayName}` : `Not running on ${selectedDayName}`}
            </span>
          </div>
        </div>

        {/* Origin → Destination full run caption */}
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <TrainFront className="size-3 text-muted-foreground/70" aria-hidden="true" />
            {train.originName} ({train.originCode}) → {train.destName} ({train.destCode})
          </span>
          <span>·</span>
          <span>{train.distanceKm} km</span>
          <span>·</span>
          <span>
            {train.stopsCount} intermediate stop{train.stopsCount === 1 ? "" : "s"}
          </span>
          <span>·</span>
          <span>{train.avgPunctualityPct}% on-time</span>
        </p>

        {/* Departure ---- Duration ---- Arrival row (mirrors uploaded screenshot) */}
        <div className="mt-3.5 grid grid-cols-[auto_1fr_auto] items-center gap-3">
          <div className="text-left">
            <p className="font-mono text-[15px] font-bold tracking-tight text-foreground sm:text-[17px]">
              {train.departTime12}
            </p>
            <p className="font-mono text-[11px] font-semibold text-muted-foreground">
              {train.from} · <span className="font-sans font-normal">{train.fromName}</span>
            </p>
          </div>

          <div className="flex flex-col items-center px-1">
            <span className="mb-1 text-[11.5px] font-medium text-muted-foreground">
              {durationReadable}
            </span>
            <div className="relative flex w-full items-center">
              <span className="size-2 shrink-0 rounded-full border-2 border-[#114b9e] bg-card dark:border-sky-400" />
              <span className="mx-1 h-0 flex-1 border-t border-dotted border-muted-foreground/55" />
              <span className="size-2 shrink-0 rounded-full bg-[#114b9e] dark:bg-sky-400" />
            </div>
            <span className="mt-1 hidden text-[10px] font-mono text-muted-foreground/80 sm:block">
              {fmtDuration(train.durationMin)} · {train.distanceKm} km
            </span>
          </div>

          <div className="text-right">
            <p className="font-mono text-[15px] font-bold tracking-tight text-foreground sm:text-[17px]">
              {train.arriveTime12}
              {train.arriveDayOffset > 0 && (
                <sup className="ml-0.5 text-[10px] font-bold text-warning">
                  +{train.arriveDayOffset}
                </sup>
              )}
            </p>
            <p className="font-mono text-[11px] font-semibold text-muted-foreground">
              <span className="hidden font-sans font-normal sm:inline">{train.toName} · </span>
              {train.to}
            </p>
          </div>
        </div>

        {/* Running days (S M T W T F S) + Chart type badge */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-label="Running days">
            {DAY_LETTERS.map((letter, dayIdx) => {
              const runsDay = train.runsDays.includes(dayIdx);
              return (
                <span
                  key={`${train.trainNo}-d-${dayIdx}`}
                  title={runsDay ? "Runs" : "Does not run"}
                  className={cn(
                    "grid size-6 place-items-center rounded-md font-mono text-[11px] font-bold",
                    runsDay
                      ? "bg-[#e8f1ff] text-[#0f3f88] dark:bg-sky-500/20 dark:text-sky-200"
                      : "bg-transparent text-muted-foreground/35 line-through decoration-muted-foreground/25"
                  )}
                >
                  {letter}
                </span>
              );
            })}
            <span className="ml-1 text-[11px] text-muted-foreground">
              {train.runsDays.length === 7
                ? "Daily"
                : `${train.runsDays.length} day${train.runsDays.length > 1 ? "s" : ""}/week`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenDetails(train, "chart")}
            className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-secondary/50 px-2.5 py-1 text-[11px] font-medium text-foreground/90 transition-colors hover:border-primary/40 hover:bg-accent/50"
          >
            <FileSpreadsheet className="size-3.5 text-primary" aria-hidden="true" />
            <span>{chartMeta.badge}</span>
          </button>
        </div>

        {/* Next 7 days availability strip */}
        <div className="scroll-thin mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {train.dateAvailability.map((slot, i) => {
            const isSelected = i === 0;
            return (
              <button
                key={slot.date}
                type="button"
                onClick={() => onSelectDate(slot.date)}
                className={cn(
                  "flex min-w-[78px] shrink-0 flex-col items-center rounded-xl border px-2 py-1.5 text-center transition-all",
                  isSelected
                    ? "border-[#114b9e] bg-[#e8f1ff]/80 ring-1 ring-[#114b9e]/30 dark:border-sky-400 dark:bg-sky-500/15"
                    : slot.runs
                      ? "border-border/70 bg-secondary/25 hover:border-primary/40"
                      : "border-dashed border-border/60 bg-muted/30 opacity-65 hover:opacity-100"
                )}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {slot.dayShort} {slot.dayNum} {slot.monthShort}
                </span>
                <span
                  className={cn(
                    "mt-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold",
                    slot.runs
                      ? statusPillClasses(slot.status, true)
                      : "text-muted-foreground"
                  )}
                >
                  {slot.runs ? shortStatusText(slot.status, slot.count, slot.rawStatus) : "No Train"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ALL Classes & Prices Grid (SL, 3E, 3A, 2A, 1A, 2S, CC, EC) */}
      <div className="border-t border-border/60 bg-secondary/20 px-4 py-3 sm:px-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Class-wise Fare &amp; Availability ({train.quota} Quota) —{" "}
            {train.liveFareLoaded ? (
              <span className="text-success">Official IRCTC Fares</span>
            ) : (
              <span>tap class for live fare &amp; seats</span>
            )}
          </p>
          <span className="font-mono text-[11px] font-semibold text-foreground/80">
            Starts {fmtRupees(train.cheapestFare)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {train.classes.map((cls) => (
            <button
              key={cls.code}
              type="button"
              onClick={() => onSelectClass(train, cls)}
              className={cn(
                "flex flex-col items-start rounded-xl border p-2.5 text-left transition-all active:scale-[0.98]",
                classCardBorder(cls, running)
              )}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="font-mono text-[12.5px] font-bold text-foreground">
                  {cls.code}
                </span>
                <span className="text-[10px] font-medium text-muted-foreground">
                  {cls.shortName}
                </span>
              </div>
              <p className="mt-1 font-mono text-[15px] font-bold tabular-nums text-foreground">
                {fmtRupees(cls.totalFare)}
              </p>
              <div className="mt-1 flex w-full items-center justify-between gap-1">
                <span
                  className={cn(
                    "inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold",
                    cls.isLiveAvailability
                      ? statusPillClasses(cls.status, running)
                      : "border-border bg-secondary/40 text-muted-foreground"
                  )}
                >
                  {running
                    ? cls.isLiveAvailability
                      ? shortStatusText(cls.status, cls.count, cls.rawStatus)
                      : "Check Live"
                    : "Not Run"}
                </span>
                {running && cls.status === "WL" && (
                  <span className="font-mono text-[9.5px] font-medium text-muted-foreground">
                    {cls.confirmChancePct}%
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Footer: Chart Timing, Amenities, Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-card px-4 py-2.5 text-[11.5px] sm:px-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3.5 text-primary/80" aria-hidden="true" />
            <span>
              1st Chart: <strong className="font-medium text-foreground">{train.chart.firstChartTime}</strong>
            </span>
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <CalendarCheck2 className="size-3.5 text-primary/80" aria-hidden="true" />
            <span>
              Final: <strong className="font-medium text-foreground">{train.chart.secondChartTime}</strong>
            </span>
          </span>
          {(train.chart.pantryAvailable || train.chart.eCateringAvailable) && (
            <span className="inline-flex items-center gap-1">
              <UtensilsCrossed className="size-3 text-muted-foreground/80" aria-hidden="true" />
              {train.chart.pantryAvailable ? "Pantry" : "E-Catering"}
            </span>
          )}
          {train.chart.autoUpgradeEligible && (
            <span className="inline-flex items-center gap-1 text-success">
              <Sparkles className="size-3" aria-hidden="true" />
              Auto-Upgrade
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {train.splitCheckSupported && onCheckSplit && (
            <button
              type="button"
              onClick={() => onCheckSplit(train)}
              className="inline-flex items-center gap-1 rounded-full border border-success/45 bg-success/12 px-3 py-1 text-[11.5px] font-bold text-success transition-colors hover:bg-success/20"
            >
              <ArrowLeftRight className="size-3.5" aria-hidden="true" />
              Find Split Ticket
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenDetails(train, "fare")}
            className="inline-flex items-center gap-1 rounded-full border border-[#114b9e]/35 bg-[#e8f1ff]/70 px-3 py-1 text-[11.5px] font-semibold text-[#0f3f88] transition-all hover:bg-[#e8f1ff] dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200"
          >
            Fare &amp; Chart
          </button>
          {onBook && (
            <button
              type="button"
              onClick={() => onBook(train)}
              className="inline-flex items-center gap-1 rounded-full bg-[#114b9e] px-3.5 py-1 text-[11.5px] font-bold text-white transition-all hover:brightness-110 dark:bg-sky-600"
            >
              Plan &amp; Book
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
