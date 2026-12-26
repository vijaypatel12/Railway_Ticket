"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  CircleX,
  Loader2,
  Network,
  Radar,
  Split,
  TrainFront,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDate, fmtDuration, fmtRupees, fmtTimeWithDay, legDurationMin } from "@/lib/format";
import { StatusBadge } from "@/features/search/status-badge";
import { subscribeToStream } from "@/lib/api/client";
import type {
  DirectCheckPayload,
  DonePayload,
  ErrorPayload,
  ProbeResultPayload,
  QuotaFilterPayload,
  RouteGraphPayload,
  SearchResult,
  SplitOption,
  TravelClass,
} from "@/lib/types";
import type { TrainSearchEntry } from "@/lib/train-catalog";

const SPLIT_CLASSES: TravelClass[] = ["SL", "3A", "2A", "1A"];

export function SplitFinderDrawer({
  open,
  train,
  journeyDate,
  onBookSplit,
  onClose,
}: {
  open: boolean;
  train: TrainSearchEntry | null;
  journeyDate: string;
  onBookSplit: (train: TrainSearchEntry, split: SplitOption, cls: TravelClass) => void;
  onClose: () => void;
}) {
  const initialCls: TravelClass = (() => {
    const found = train?.classes.find((c) => SPLIT_CLASSES.includes(c.code as TravelClass));
    return (found?.code as TravelClass) ?? "SL";
  })();

  const [selectedClass, setSelectedClass] = useState<TravelClass>(initialCls);
  const [phase, setPhase] = useState<"idle" | "streaming" | "done" | "error">("idle");
  const [directInfo, setDirectInfo] = useState<DirectCheckPayload | null>(null);
  const [stopsCount, setStopsCount] = useState<number>(0);
  const [quotaInfo, setQuotaInfo] = useState<QuotaFilterPayload | null>(null);
  const [probes, setProbes] = useState<Map<string, "probing" | ProbeResultPayload>>(new Map());
  const [result, setResult] = useState<SearchResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);

  const runLiveSplitCheck = (targetTrain: TrainSearchEntry, cls: TravelClass) => {
    unsubRef.current?.();
    setPhase("streaming");
    setDirectInfo(null);
    setStopsCount(0);
    setQuotaInfo(null);
    setProbes(new Map());
    setResult(null);
    setErrorMsg(null);

    const quota =
      targetTrain.quota === "TQ" || targetTrain.quota === "LD" ? targetTrain.quota : "GN";

    unsubRef.current = subscribeToStream(
      {
        from: targetTrain.from,
        to: targetTrain.to,
        date: journeyDate,
        class: cls,
        quota,
        train: targetTrain.trainNo,
      },
      {
        onEvent: (name, data) => {
          if (name === "direct_check") {
            setDirectInfo(data as DirectCheckPayload);
          } else if (name === "route_graph_loaded") {
            setStopsCount((data as RouteGraphPayload).stops);
          } else if (name === "quota_filter") {
            setQuotaInfo(data as QuotaFilterPayload);
          } else if (name === "probe_started") {
            const st = (data as { station: string }).station;
            setProbes((prev) => new Map(prev).set(st, "probing"));
          } else if (name === "probe_result") {
            const payload = data as ProbeResultPayload;
            setProbes((prev) => new Map(prev).set(payload.station, payload));
          } else if (name === "done") {
            setResult((data as DonePayload).result);
            setPhase("done");
            unsubRef.current?.();
          } else if (name === "error") {
            setErrorMsg((data as ErrorPayload).message);
            setPhase("error");
            unsubRef.current?.();
          }
        },
        onTransportError: () => {
          setErrorMsg("Could not connect to the live split-ticket stream. Please try again.");
          setPhase("error");
        },
      }
    );
  };

  useEffect(() => {
    if (!open || !train) return;
    const t = window.setTimeout(() => {
      runLiveSplitCheck(train, initialCls);
    }, 0);
    return () => {
      window.clearTimeout(t);
      unsubRef.current?.();
    };
  }, [open, train?.trainNo, journeyDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const handleClassChange = (cls: TravelClass) => {
    setSelectedClass(cls);
    if (train) runLiveSplitCheck(train, cls);
  };

  const availableSplitClasses = train
    ? SPLIT_CLASSES.filter((c) => train.classes.some((tc) => tc.code === c))
    : SPLIT_CLASSES;
  const classTabs = availableSplitClasses.length > 0 ? availableSplitClasses : SPLIT_CLASSES;

  return (
    <AnimatePresence>
      {open && train && (
        <>
          <motion.div
            key="split-finder-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[55] bg-ink/50 backdrop-blur-[3px]"
            aria-hidden="true"
          />
          <motion.div
            key="split-finder-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Split tickets for ${train.trainNo} ${train.trainName}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="fixed inset-y-0 right-0 z-[55] flex w-full max-w-xl flex-col overflow-hidden border-l border-border bg-background shadow-lift"
          >
            {/* Header */}
            <div className="shrink-0 bg-gradient-to-r from-[#0f766e] to-[#114b9e] px-5 pb-4 pt-5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider">
                    <Split className="size-3" aria-hidden="true" />
                    Live Split-Ticket Finder
                  </span>
                  <h2 className="mt-1.5 font-display text-lg font-bold leading-snug">
                    {train.trainNo} · {train.trainName}
                  </h2>
                  <p className="text-[12px] text-white/85">
                    {train.fromName} ({train.from}) → {train.toName} ({train.to}) ·{" "}
                    {fmtDate(journeyDate)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close split finder"
                  className="grid size-9 place-items-center rounded-full bg-white/15 hover:bg-white/25"
                >
                  <X className="size-4.5" aria-hidden="true" />
                </button>
              </div>

              {/* Class selector */}
              <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-white/80">
                  Class:
                </span>
                {classTabs.map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => handleClassChange(cls)}
                    className={cn(
                      "rounded-full px-3 py-1 font-mono text-[12px] font-bold transition-all",
                      selectedClass === cls
                        ? "bg-white text-[#0f766e] shadow-sm"
                        : "bg-white/15 text-white hover:bg-white/25"
                    )}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* Live Agent Progress */}
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-[13.5px] font-semibold">
                    {phase === "streaming" ? (
                      <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
                    ) : phase === "error" ? (
                      <CircleX className="size-4 text-danger" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
                    )}
                    {phase === "streaming"
                      ? "Checking live split legs via RailRadar + irctc.dev…"
                      : phase === "error"
                        ? "Split check paused"
                        : "Live Split Analysis Complete"}
                  </h3>
                  {result?.stats.dataSource && (
                    <span className="rounded-full bg-success/12 px-2 py-0.5 text-[10px] font-bold uppercase text-success">
                      {result.stats.dataSource}
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-2.5 text-[12.5px]">
                  {directInfo && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/35 px-3 py-2">
                      <span className="flex items-center gap-1.5 font-medium">
                        <TrainFront className="size-4 text-primary" aria-hidden="true" />
                        Direct ({train.from} → {train.to})
                      </span>
                      <StatusBadge status={directInfo.status} count={directInfo.count} size="sm" />
                    </div>
                  )}

                  {stopsCount > 0 && quotaInfo && (
                    <div className="rounded-xl bg-secondary/35 px-3 py-2 text-[12px] text-muted-foreground">
                      <p className="flex items-center gap-1.5 font-medium text-foreground">
                        <Network className="size-3.5 text-primary" aria-hidden="true" />
                        {stopsCount} intermediate stops scanned →{" "}
                        <strong className="text-warning">
                          {quotaInfo.candidates.length} quota junctions checked
                        </strong>{" "}
                        ({quotaInfo.skipped} skipped)
                      </p>
                      <div className="mt-2 space-y-1.5">
                        {quotaInfo.candidates.map((c) => {
                          const pState = probes.get(c.code);
                          return (
                            <div
                              key={c.code}
                              className="flex items-center justify-between rounded-lg border border-border/60 bg-card px-2.5 py-1.5"
                            >
                              <span className="font-medium text-foreground">
                                <Radar className="mr-1.5 inline size-3.5 text-warning" aria-hidden="true" />
                                {c.name} <span className="font-mono text-[11px] text-muted-foreground">({c.code})</span>
                              </span>
                              {!pState || pState === "probing" ? (
                                <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
                              ) : (
                                <StatusBadge status={pState.status} count={pState.count} size="sm" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {phase === "error" && errorMsg && (
                    <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-danger">
                      {errorMsg}
                    </p>
                  )}
                </div>
              </div>

              {/* Split Results */}
              {phase === "done" && result && result.splits.length > 0 && (
                <div className="space-y-3">
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Split Ticket Options Found ({result.splits.length}) — Same Train, 2 Separate Tickets
                  </p>
                  {result.splits.map((split) => {
                    const [l1, l2] = split.legs;
                    return (
                      <div
                        key={`${split.trainNo}-${split.junction.code}`}
                        className="overflow-hidden rounded-2xl border border-success/40 bg-card shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2 bg-success/10 px-4 py-2.5 text-[12px]">
                          <span className="inline-flex items-center gap-1.5 font-bold text-success">
                            <ArrowLeftRight className="size-3.5" aria-hidden="true" />
                            Via {split.junction.name} ({split.junction.code}) · {split.junction.haltMin}m halt
                          </span>
                          <span className="font-mono text-sm font-extrabold text-foreground">
                            {fmtRupees(split.totalFare)} total
                          </span>
                        </div>

                        <div className="space-y-2.5 p-4">
                          {/* Ticket 1 */}
                          <div className="rounded-xl border border-border/80 bg-secondary/20 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                                Ticket 1 · {l1.from} → {l1.to}
                              </span>
                              <StatusBadge status={l1.status} count={l1.count} size="sm" />
                            </div>
                            <div className="mt-1 flex items-center justify-between font-mono text-[13px]">
                              <span>
                                {fmtTimeWithDay(l1.departTime, l1.departDayOffset)} →{" "}
                                {fmtTimeWithDay(l1.arriveTime, l1.arriveDayOffset)}{" "}
                                <span className="text-[11px] text-muted-foreground">
                                  ({fmtDuration(legDurationMin(l1))})
                                </span>
                              </span>
                              <span className="font-bold">{fmtRupees(l1.fare)}</span>
                            </div>
                          </div>

                          {/* Switch notice */}
                          <p className="text-center text-[11px] font-semibold text-warning">
                            ↓ Switch berth at {split.junction.name} ({split.junction.code}) · Same train ({split.trainNo}) ↓
                          </p>

                          {/* Ticket 2 */}
                          <div className="rounded-xl border border-border/80 bg-secondary/20 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                                Ticket 2 · {l2.from} → {l2.to}
                              </span>
                              <StatusBadge status={l2.status} count={l2.count} size="sm" />
                            </div>
                            <div className="mt-1 flex items-center justify-between font-mono text-[13px]">
                              <span>
                                {fmtTimeWithDay(l2.departTime, l2.departDayOffset)} →{" "}
                                {fmtTimeWithDay(l2.arriveTime, l2.arriveDayOffset)}{" "}
                                <span className="text-[11px] text-muted-foreground">
                                  ({fmtDuration(legDurationMin(l2))})
                                </span>
                              </span>
                              <span className="font-bold">{fmtRupees(l2.fare)}</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <p className="text-[11.5px] text-muted-foreground">
                              Direct fare: <strong className="font-mono">{fmtRupees(result.direct.fare)}</strong>
                            </p>
                            <button
                              type="button"
                              onClick={() => onBookSplit(train, split, selectedClass)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#114b9e] px-4 text-[12.5px] font-bold text-white shadow-sm hover:brightness-110 dark:bg-sky-600"
                            >
                              Plan Split &amp; Book ({fmtRupees(split.totalFare)})
                              <ArrowRight className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {phase === "done" && result && result.splits.length === 0 && (
                <div className="rounded-2xl border border-dashed border-border bg-card p-5 text-center">
                  <p className="font-display text-[15px] font-semibold">
                    No split ticket needed or found for {selectedClass}
                  </p>
                  <p className="mt-1.5 text-[12.5px] text-muted-foreground">
                    {result.reason ??
                      "Try switching class above or checking another train on this route."}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
