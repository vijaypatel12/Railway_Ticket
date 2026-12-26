"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpDown,
  CalendarDays,
  ChevronDown,
  CreditCard,
  FileSpreadsheet,
  Info,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrainFront,
} from "lucide-react";
import { StationInput } from "@/features/search/station-input";
import { stationByCode, type Station } from "@/data/stations";
import { addDaysISO, fmtDate, fmtDuration, fmtRupees, todayISO } from "@/lib/format";
import {
  CLASS_DISPLAY_ORDER,
  CLASS_META,
  FULL_QUOTAS,
  PAYMENT_METHODS,
  QUOTA_META,
  RAILWAY_BOOKING_CRITERIA,
  REFUND_SLABS,
  type FullQuota,
  type FullTravelClass,
  type TrainType,
} from "@/lib/rail-rules";
import type {
  ClassFareDetail,
  TrainSearchEntry,
  TrainSearchResponse,
} from "@/lib/train-catalog";
import { cn } from "@/lib/utils";
import { TrainCard } from "./train-card";
import { TrainDetailDrawer } from "./train-detail-drawer";
import { BookingFlowDrawer } from "./booking-flow-drawer";
import { SplitFinderDrawer } from "./split-finder-drawer";
import type { SplitOption, TravelClass } from "@/lib/types";

type SortMode = "departure" | "duration" | "fare" | "punctuality";

const QUICK_ROUTES: { from: string; to: string; label: string }[] = [
  { from: "PPI", to: "BPL", label: "Pipariya → Bhopal" },
  { from: "PPI", to: "JBP", label: "Pipariya → Jabalpur" },
  { from: "BPL", to: "CSMT", label: "Bhopal → CSMT" },
  { from: "NDLS", to: "BCT", label: "Delhi → Mumbai" },
  { from: "NDLS", to: "HWH", label: "Delhi → Howrah" },
  { from: "JBP", to: "PPI", label: "Jabalpur → Pipariya" },
];

export function TrainExplorer({
  onSwitchToSplit,
  defaultFrom = "PPI",
  defaultTo = "JBP",
}: {
  onSwitchToSplit?: (from: string, to: string, date: string, trainNo?: string) => void;
  defaultFrom?: string;
  defaultTo?: string;
}) {
  const [from, setFrom] = useState<Station | null>(() => stationByCode(defaultFrom) ?? null);
  const [to, setTo] = useState<Station | null>(() => stationByCode(defaultTo) ?? null);
  const [date, setDate] = useState<string>("");
  const [minDate, setMinDate] = useState<string>("");
  const [quota, setQuota] = useState<FullQuota>("GN");
  const [filterMode, setFilterMode] = useState<"all" | "date">("all");

  // Client-side refinements
  const [classFilter, setClassFilter] = useState<FullTravelClass | "ALL">("ALL");
  const [typeFilter, setTypeFilter] = useState<TrainType | "ALL">("ALL");
  const [avlOnly, setAvlOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortMode>("departure");
  const [showCriteriaGuide, setShowCriteriaGuide] = useState(false);

  // API state
  const [data, setData] = useState<TrainSearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [swapDeg, setSwapDeg] = useState(0);

  // Drawer state
  const [drawerTrain, setDrawerTrain] = useState<TrainSearchEntry | null>(null);
  const [drawerClass, setDrawerClass] = useState<string | undefined>(undefined);
  const [drawerTab, setDrawerTab] = useState<"fare" | "chart" | "route" | "rules">("fare");

  // Booking flow drawer state
  const [bookingTrain, setBookingTrain] = useState<TrainSearchEntry | null>(null);
  const [bookingClass, setBookingClass] = useState<string | undefined>(undefined);
  const [bookingSplit, setBookingSplit] = useState<SplitOption | null>(null);
  const [bookingSessionId, setBookingSessionId] = useState(0);

  // Integrated Split-Ticket Finder drawer state
  const [splitTrain, setSplitTrain] = useState<TrainSearchEntry | null>(null);

  const runSearch = useCallback(
    async (opts: {
      fromCode: string;
      toCode: string;
      travelDate: string;
      selectedQuota: FullQuota;
      mode: "all" | "date";
    }) => {
      if (!opts.fromCode || !opts.toCode) {
        setError("Please select both start (From) and destination (To) stations.");
        return;
      }
      if (opts.fromCode === opts.toCode) {
        setError("Start station and destination cannot be the same.");
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const q = new URLSearchParams({
          from: opts.fromCode,
          to: opts.toCode,
          date: opts.travelDate,
          quota: opts.selectedQuota,
          filter: opts.mode,
        });
        const res = await fetch(`/api/trains?${q.toString()}`, { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) {
          setError(json?.message ?? "Failed to search trains.");
          setData(null);
        } else {
          setData(json as TrainSearchResponse);
        }
      } catch {
        setError("Network error while searching trains. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const t = todayISO();
    let cancelled = false;
    const q = new URLSearchParams({
      from: defaultFrom,
      to: defaultTo,
      date: t,
      quota: "GN",
      filter: "all",
    });
    fetch(`/api/trains?${q.toString()}`, { cache: "no-store" })
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (cancelled) return;
        setMinDate(t);
        setDate(t);
        if (ok) {
          setData(json as TrainSearchResponse);
          setError(null);
        } else {
          setError(json?.message ?? "Failed to search trains.");
        }
      })
      .catch(() => {
        if (cancelled) return;
        setMinDate(t);
        setDate(t);
        setError("Network error while searching trains. Please try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [defaultFrom, defaultTo]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!from || !to) {
      setError("Please pick both From and To stations from the list.");
      return;
    }
    const targetDate = date || todayISO();
    void runSearch({
      fromCode: from.code,
      toCode: to.code,
      travelDate: targetDate,
      selectedQuota: quota,
      mode: filterMode,
    });
  };

  const applyQuickRoute = (fCode: string, tCode: string) => {
    const f = stationByCode(fCode) ?? null;
    const t = stationByCode(tCode) ?? null;
    setFrom(f);
    setTo(t);
    setClassFilter("ALL");
    setTypeFilter("ALL");
    setAvlOnly(false);
    const targetDate = date || todayISO();
    void runSearch({
      fromCode: fCode,
      toCode: tCode,
      travelDate: targetDate,
      selectedQuota: quota,
      mode: filterMode,
    });
  };

  const swapStations = () => {
    if (!from && !to) return;
    setSwapDeg((d) => d + 180);
    const nextFrom = to;
    const nextTo = from;
    setFrom(nextFrom);
    setTo(nextTo);
    if (nextFrom && nextTo && date) {
      void runSearch({
        fromCode: nextFrom.code,
        toCode: nextTo.code,
        travelDate: date,
        selectedQuota: quota,
        mode: filterMode,
      });
    }
  };

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    if (from && to && nextDate) {
      void runSearch({
        fromCode: from.code,
        toCode: to.code,
        travelDate: nextDate,
        selectedQuota: quota,
        mode: filterMode,
      });
    }
  };

  const handleQuotaChange = (nextQuota: FullQuota) => {
    setQuota(nextQuota);
    if (from && to && date) {
      void runSearch({
        fromCode: from.code,
        toCode: to.code,
        travelDate: date,
        selectedQuota: nextQuota,
        mode: filterMode,
      });
    }
  };

  const handleFilterModeChange = (nextMode: "all" | "date") => {
    setFilterMode(nextMode);
    if (from && to && date) {
      void runSearch({
        fromCode: from.code,
        toCode: to.code,
        travelDate: date,
        selectedQuota: quota,
        mode: nextMode,
      });
    }
  };

  // Available types & classes from current response
  const availableTypes = useMemo(() => {
    if (!data) return [] as TrainType[];
    return [...new Set(data.trains.map((t) => t.type))];
  }, [data]);

  const lowestFareByClass = useMemo(() => {
    const map = new Map<FullTravelClass, { min: number; code: FullTravelClass }>();
    if (!data) return map;
    for (const tr of data.trains) {
      for (const c of tr.classes) {
        const prev = map.get(c.code);
        if (!prev || c.totalFare < prev.min) {
          map.set(c.code, { min: c.totalFare, code: c.code });
        }
      }
    }
    return map;
  }, [data]);

  const visibleTrains = useMemo(() => {
    if (!data) return [];
    let list = [...data.trains];
    if (classFilter !== "ALL") {
      list = list.filter((t) => t.classes.some((c) => c.code === classFilter));
    }
    if (typeFilter !== "ALL") {
      list = list.filter((t) => t.type === typeFilter);
    }
    if (avlOnly) {
      list = list.filter(
        (t) =>
          t.runsOnSelectedDate &&
          t.classes.some(
            (c) => (classFilter === "ALL" || c.code === classFilter) && c.status === "CNF"
          )
      );
    }
    switch (sortBy) {
      case "duration":
        list.sort((a, b) => a.durationMin - b.durationMin);
        break;
      case "fare":
        list.sort((a, b) => a.cheapestFare - b.cheapestFare);
        break;
      case "punctuality":
        list.sort((a, b) => b.avgPunctualityPct - a.avgPunctualityPct);
        break;
      default:
        list.sort((a, b) => a.departTime.localeCompare(b.departTime));
    }
    return list;
  }, [data, classFilter, typeFilter, avlOnly, sortBy]);

  const fastestMin = useMemo(() => {
    if (!data?.trains.length) return 0;
    return Math.min(...data.trains.map((t) => t.durationMin));
  }, [data]);

  const hydrateLiveTrain = useCallback(
    async (train: TrainSearchEntry, target: "drawer" | "booking") => {
      if (train.liveScheduleLoaded && train.liveAvailabilityLoaded && train.liveFareLoaded) {
        return;
      }
      const currentDate = data?.date ?? date ?? todayISO();
      try {
        const q = new URLSearchParams({
          from: train.from,
          to: train.to,
          date: currentDate,
          quota: train.quota,
        });
        const res = await fetch(`/api/trains/${encodeURIComponent(train.trainNo)}?${q.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const live = (await res.json()) as {
          schedule?: TrainSearchEntry["schedule"];
          coachComposition?: string;
          originCode?: string;
          originName?: string;
          destCode?: string;
          destName?: string;
          distanceKm?: number;
          classes?: TrainSearchEntry["classes"];
          dateAvailability?: TrainSearchEntry["dateAvailability"];
          liveFareLoaded?: boolean;
          liveAvailabilityLoaded?: boolean;
          liveScheduleLoaded?: boolean;
        };
        const merged: TrainSearchEntry = {
          ...train,
          schedule: live.schedule?.length ? live.schedule : train.schedule,
          coachComposition: live.coachComposition ?? train.coachComposition,
          originCode: live.originCode ?? train.originCode,
          originName: live.originName ?? train.originName,
          destCode: live.destCode ?? train.destCode,
          destName: live.destName ?? train.destName,
          distanceKm: live.distanceKm ?? train.distanceKm,
          classes: live.classes?.length ? live.classes : train.classes,
          dateAvailability: live.dateAvailability?.length
            ? live.dateAvailability
            : train.dateAvailability,
          cheapestFare: live.classes?.length
            ? Math.min(...live.classes.map((c) => c.totalFare))
            : train.cheapestFare,
          dataSource: live.liveFareLoaded || live.liveAvailabilityLoaded ? "live" : "mixed",
          liveFareLoaded: live.liveFareLoaded ?? train.liveFareLoaded,
          liveAvailabilityLoaded: live.liveAvailabilityLoaded ?? train.liveAvailabilityLoaded,
          liveScheduleLoaded: live.liveScheduleLoaded ?? train.liveScheduleLoaded,
        };
        setData((prev) =>
          prev
            ? {
                ...prev,
                trains: prev.trains.map((t) => (t.trainNo === train.trainNo ? merged : t)),
              }
            : prev
        );
        if (target === "drawer") {
          setDrawerTrain((prev) => (prev?.trainNo === train.trainNo ? merged : prev));
        } else {
          setBookingTrain((prev) => (prev?.trainNo === train.trainNo ? merged : prev));
        }
      } catch {
        /* keep already-loaded train details silently */
      }
    },
    [data?.date, date]
  );

  const handleOpenClass = (train: TrainSearchEntry, cls: ClassFareDetail) => {
    setDrawerTrain(train);
    setDrawerClass(cls.code);
    setDrawerTab("fare");
    void hydrateLiveTrain(train, "drawer");
  };

  const handleOpenDetails = (
    train: TrainSearchEntry,
    initialTab: "fare" | "chart" | "route" | "rules" = "fare"
  ) => {
    setDrawerTrain(train);
    setDrawerClass(undefined);
    setDrawerTab(initialTab);
    void hydrateLiveTrain(train, "drawer");
  };

  const handleStartBooking = (
    train: TrainSearchEntry,
    classCode?: string,
    split: SplitOption | null = null
  ) => {
    setDrawerTrain(null);
    setSplitTrain(null);
    setBookingTrain(train);
    setBookingClass(classCode);
    setBookingSplit(split);
    setBookingSessionId((n) => n + 1);
    if (!split) void hydrateLiveTrain(train, "booking");
  };

  const handleBookSplit = (
    train: TrainSearchEntry,
    split: SplitOption,
    cls: TravelClass
  ) => {
    handleStartBooking(train, cls, split);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      {/* Blue Railway Search Form Card (inspired by uploaded screenshot) */}
      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-[24px] border border-[#114b9e]/20 bg-card shadow-lift dark:border-sky-500/20"
      >
        <div className="bg-[#114b9e] px-4 py-4 text-white sm:px-6 sm:py-5 dark:bg-[#0d2d57]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrainFront className="size-5 text-white/90" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold tracking-tight sm:text-xl">
                Search Trains, Dates, Chart & Class Fares
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium">
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  error
                    ? "bg-rose-300"
                    : data?.dataSource === "demo"
                      ? "bg-amber-300"
                      : data
                        ? "bg-emerald-300"
                        : "bg-white/70"
                )}
                aria-hidden="true"
              />
              {error
                ? "Live API unavailable"
                : data?.sourceSummary
                  ? data.sourceSummary
                  : "Connecting to live railway APIs…"}
            </span>
          </div>
          <p className="mt-1 text-[12.5px] text-white/80">
            Select start station, destination & journey date to view train numbers, timings, running days, upcoming dates, chart type, payment breakup & all class prices.
          </p>
        </div>

        <div className="p-4 sm:p-6">
          {/* From / Swap / To / Date row */}
          <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_185px] md:items-start">
            <StationInput
              label="From (Start Journey)"
              station={from}
              disabled={loading}
              onSelect={(s) => {
                setFrom(s);
                setError(null);
              }}
            />
            <div className="flex items-center justify-center md:pt-7">
              <motion.button
                type="button"
                onClick={swapStations}
                animate={{ rotate: swapDeg }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
                aria-label="Swap start and destination stations"
                className="grid size-10 place-items-center rounded-full border border-border bg-secondary/40 text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
              >
                <ArrowUpDown className="size-4 rotate-90 md:rotate-0" aria-hidden="true" />
              </motion.button>
            </div>
            <StationInput
              label="To (End Point)"
              station={to}
              disabled={loading}
              onSelect={(s) => {
                setTo(s);
                setError(null);
              }}
            />
            <div>
              <label
                htmlFor="explorer-date"
                className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Journey Date
              </label>
              <div className="relative">
                <CalendarDays
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70"
                  aria-hidden="true"
                />
                <input
                  id="explorer-date"
                  type="date"
                  min={minDate}
                  value={date}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="h-11 w-full rounded-xl border border-input bg-card pl-9 pr-2.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>
          </div>

          {/* Quick date pills + Quota selector */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Quick Date:
              </span>
              {[
                { label: "Today", offset: 0 },
                { label: "Tomorrow", offset: 1 },
                { label: "+2 Days", offset: 2 },
                { label: "+3 Days", offset: 3 },
              ].map((d) => {
                const iso = addDaysISO(minDate || todayISO(), d.offset);
                const active = date === iso;
                return (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => handleDateChange(iso)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors",
                      active
                        ? "border-[#114b9e] bg-[#e8f1ff] text-[#0f3f88] dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-200"
                        : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Quota:
              </span>
              {FULL_QUOTAS.map((q) => (
                <button
                  key={q}
                  type="button"
                  title={QUOTA_META[q].rule}
                  onClick={() => handleQuotaChange(q)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition-colors",
                    quota === q
                      ? "border-[#114b9e] bg-[#114b9e] text-white dark:border-sky-500 dark:bg-sky-600"
                      : "border-border bg-card text-foreground/85 hover:border-primary/40"
                  )}
                >
                  {q} <span className="hidden font-normal opacity-85 sm:inline">· {QUOTA_META[q].name.split(" ")[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          {/* Submit + Popular Routes */}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="submit"
              disabled={loading}
              className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#114b9e] px-6 text-[14px] font-semibold text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-70 dark:bg-sky-600"
            >
              <Search className="size-4" aria-hidden="true" />
              {loading ? "Searching trains…" : "Search Trains"}
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Popular:
              </span>
              {QUICK_ROUTES.map((r) => (
                <button
                  key={`${r.from}-${r.to}`}
                  type="button"
                  onClick={() => applyQuickRoute(r.from, r.to)}
                  className="rounded-full border border-border bg-secondary/40 px-2.5 py-1 text-[11.5px] font-medium transition-colors hover:border-[#114b9e]/50 hover:bg-[#e8f1ff]/60 dark:hover:bg-sky-500/15"
                >
                  {r.from} → {r.to}
                </button>
              ))}
            </div>
          </div>
        </div>
      </form>

      {/* Filter Bar (mirrors screenshot's "Filter by: All Dates") */}
      {data && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border/80 bg-card/85 px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              Filter by:
            </span>

            <select
              aria-label="Filter by date"
              value={filterMode}
              onChange={(e) => handleFilterModeChange(e.target.value as "all" | "date")}
              className="h-8 rounded-lg border border-[#114b9e]/30 bg-[#e8f1ff] px-2.5 text-[12px] font-semibold text-[#0f3f88] focus:outline-none dark:border-sky-400/40 dark:bg-sky-500/20 dark:text-sky-200"
            >
              <option value="all">All Dates (All Trains)</option>
              <option value="date">Running on {fmtDate(data.date)}</option>
            </select>

            <select
              aria-label="Filter by class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value as FullTravelClass | "ALL")}
              className="h-8 rounded-lg border border-border bg-secondary/40 px-2.5 text-[12px] font-medium focus:outline-none"
            >
              <option value="ALL">All Classes</option>
              {CLASS_DISPLAY_ORDER.filter((c) => lowestFareByClass.has(c)).map((c) => (
                <option key={c} value={c}>
                  {c} · {CLASS_META[c].shortName}
                </option>
              ))}
            </select>

            {availableTypes.length > 1 && (
              <select
                aria-label="Filter by train type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as TrainType | "ALL")}
                className="h-8 rounded-lg border border-border bg-secondary/40 px-2.5 text-[12px] font-medium focus:outline-none"
              >
                <option value="ALL">All Train Types</option>
                {availableTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setAvlOnly((v) => !v)}
              className={cn(
                "h-8 rounded-lg border px-2.5 text-[12px] font-semibold transition-colors",
                avlOnly
                  ? "border-success/50 bg-success/12 text-success"
                  : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground"
              )}
            >
              AVL Only
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11.5px] font-medium text-muted-foreground">Sort:</span>
            <select
              aria-label="Sort trains"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="h-8 rounded-lg border border-border bg-secondary/40 px-2.5 text-[12px] font-medium focus:outline-none"
            >
              <option value="departure">Earliest Departure</option>
              <option value="duration">Fastest Duration</option>
              <option value="fare">Lowest Fare</option>
              <option value="punctuality">Best Punctuality</option>
            </select>
          </div>
        </div>
      )}

      {/* Route Summary Banner (mirrors screenshot's PPI ---- JBP card) */}
      {data && (
        <div className="overflow-hidden rounded-[20px] border border-border/80 bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <div>
                  <p className="font-display text-2xl font-bold tracking-tight text-[#114b9e] dark:text-sky-400">
                    {data.from}
                  </p>
                  <p className="text-[12px] font-medium text-muted-foreground">{data.fromName}</p>
                </div>
                <div className="flex flex-1 items-center gap-2 px-1">
                  <span className="size-2.5 shrink-0 rounded-full border-2 border-[#114b9e] dark:border-sky-400" />
                  <span className="h-0 flex-1 border-t-2 border-dotted border-muted-foreground/40" />
                  <span className="size-2.5 shrink-0 rounded-full bg-[#114b9e] dark:bg-sky-400" />
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl font-bold tracking-tight text-[#114b9e] dark:text-sky-400">
                    {data.to}
                  </p>
                  <p className="text-[12px] font-medium text-muted-foreground">{data.toName}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-3 text-[12px] sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
              <div>
                <p className="text-[10.5px] uppercase tracking-wider text-muted-foreground">Trains Found</p>
                <p className="font-mono text-[15px] font-bold">
                  {visibleTrains.length} <span className="text-[11px] font-normal text-muted-foreground">({data.runningOnDateCount} run {data.dayName})</span>
                </p>
              </div>
              {fastestMin > 0 && (
                <div>
                  <p className="text-[10.5px] uppercase tracking-wider text-muted-foreground">Fastest</p>
                  <p className="font-mono text-[15px] font-bold">{fmtDuration(fastestMin)}</p>
                </div>
              )}
              <div>
                <p className="text-[10.5px] uppercase tracking-wider text-muted-foreground">Date</p>
                <p className="font-mono text-[13px] font-bold">{fmtDate(data.date)}</p>
              </div>
            </div>
          </div>

          {/* All-Class Lowest Fare Overview Strip */}
          {lowestFareByClass.size > 0 && (
            <div className="border-t border-border/60 bg-secondary/25 px-5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Lowest Fares ({data.quota}):
                </span>
                {CLASS_DISPLAY_ORDER.filter((c) => lowestFareByClass.has(c)).map((c) => {
                  const info = lowestFareByClass.get(c)!;
                  const active = classFilter === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setClassFilter(active ? "ALL" : c)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] transition-colors",
                        active
                          ? "border-[#114b9e] bg-[#114b9e] text-white dark:border-sky-400 dark:bg-sky-600"
                          : "border-border bg-card hover:border-primary/40"
                      )}
                    >
                      <span className="font-mono font-bold">{c}</span>
                      <span className="opacity-75">{CLASS_META[c].shortName}</span>
                      <span className="font-mono font-bold">{fmtRupees(info.min)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Loading skeletons */}
      {loading && (
        <div className="space-y-4">
          {[1, 2, 3].map((k) => (
            <div key={k} className="shimmer h-56 rounded-[20px] border border-border/60 bg-card/60" />
          ))}
        </div>
      )}

      {/* Results list */}
      {!loading && data && visibleTrains.length > 0 && (
        <div className="space-y-4">
          {visibleTrains.map((train, i) => (
            <TrainCard
              key={train.trainNo}
              train={train}
              selectedDayName={data.dayName}
              index={i}
              onSelectClass={handleOpenClass}
              onSelectDate={handleDateChange}
              onOpenDetails={handleOpenDetails}
              onBook={(tr) => handleStartBooking(tr)}
              onCheckSplit={(tr) => setSplitTrain(tr)}
            />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && data && visibleTrains.length === 0 && (
        <div className="rounded-[22px] border border-border bg-card p-8 text-center shadow-sm">
          <TrainFront className="mx-auto size-10 text-muted-foreground/50" aria-hidden="true" />
          <h3 className="mt-3 font-display text-lg font-semibold">
            {data.trains.length > 0
              ? "No trains match your current filters"
              : `No trains in demo catalogue for ${data.from} → ${data.to}`}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] text-muted-foreground">
            {data.trains.length > 0
              ? "Try switching filter to 'All Dates', clearing the class filter, or turning off 'AVL Only'."
              : "Try one of the popular corridors below — every intermediate stop pair along those trains is searchable too."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {data.trains.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setClassFilter("ALL");
                  setTypeFilter("ALL");
                  setAvlOnly(false);
                  handleFilterModeChange("all");
                }}
                className="rounded-full bg-[#114b9e] px-4 py-2 text-[12.5px] font-semibold text-white"
              >
                Reset Filters
              </button>
            )}
            {(data.popularAlternatives ?? QUICK_ROUTES).map((r) => (
              <button
                key={`${r.from}-${r.to}`}
                type="button"
                onClick={() => applyQuickRoute(r.from, r.to)}
                className="rounded-full border border-border bg-secondary/50 px-3.5 py-2 text-[12.5px] font-medium hover:border-primary/50"
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      {data && (
        <p className="flex items-start gap-2 rounded-xl border border-warning/25 bg-warning/5 px-4 py-2.5 text-[11.5px] text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
          <span>{data.note}</span>
        </p>
      )}

      {/* Complete Railway Criteria, Charting & Payment Reference Card */}
      <div className="overflow-hidden rounded-[22px] border border-border/80 bg-card shadow-sm">
        <button
          type="button"
          onClick={() => setShowCriteriaGuide((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-secondary/25"
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
            <div>
              <h3 className="font-display text-[15px] font-semibold">
                Complete Indian Railways Booking Criteria, Chart Rules, Payment & Refund Guide
              </h3>
              <p className="text-[12px] text-muted-foreground">
                ARP 60 days · Chart prep timings · UPI/Card fees · GST · Tatkal/Ladies/Sr. Citizen rules · Refund slabs
              </p>
            </div>
          </div>
          <ChevronDown
            className={cn(
              "size-5 shrink-0 text-muted-foreground transition-transform",
              showCriteriaGuide && "rotate-180"
            )}
            aria-hidden="true"
          />
        </button>

        {showCriteriaGuide && (
          <div className="grid gap-4 border-t border-border/70 p-5 md:grid-cols-2">
            <div className="space-y-2.5">
              <h4 className="flex items-center gap-1.5 text-[13px] font-semibold">
                <Sparkles className="size-4 text-primary" aria-hidden="true" />
                Booking Rules & Eligibility
              </h4>
              {RAILWAY_BOOKING_CRITERIA.map((c) => (
                <div key={c.title} className="rounded-xl border border-border/60 bg-secondary/20 p-3 text-[12px]">
                  <p className="font-semibold text-foreground">{c.title}</p>
                  <p className="mt-0.5 text-muted-foreground">{c.detail}</p>
                </div>
              ))}
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-[13px] font-semibold">
                  <CreditCard className="size-4 text-primary" aria-hidden="true" />
                  Payment Charges & Refund Time
                </h4>
                {PAYMENT_METHODS.map((pm) => (
                  <div key={pm.method} className="rounded-xl border border-border/60 bg-secondary/20 p-3 text-[12px]">
                    <p className="font-semibold">{pm.method}</p>
                    <p className="mt-0.5 text-muted-foreground">{pm.gatewayFee}</p>
                    <p className="mt-0.5 text-[11px] text-success">Refund: {pm.refundTime}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-[13px] font-semibold">
                  <FileSpreadsheet className="size-4 text-primary" aria-hidden="true" />
                  Cancellation & Refund Slabs
                </h4>
                {REFUND_SLABS.map((slab) => (
                  <div key={slab.window} className="rounded-xl border border-border/60 bg-secondary/20 p-3 text-[12px]">
                    <p className="font-semibold">{slab.window}</p>
                    <p className="mt-0.5 text-muted-foreground">
                      Non-AC: <strong className="text-foreground">{slab.nonAC}</strong>
                    </p>
                    <p className="text-muted-foreground">
                      AC: <strong className="text-foreground">{slab.ac}</strong>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Train Detail & Payment Breakup Drawer */}
      <TrainDetailDrawer
        key={`${drawerTrain?.trainNo ?? "closed"}-${drawerTab}-${drawerClass ?? "default"}`}
        train={drawerTrain}
        selectedClassCode={drawerClass}
        initialTab={drawerTab}
        selectedDate={data?.date ?? date ?? todayISO()}
        onSelectDate={handleDateChange}
        onStartBooking={handleStartBooking}
        onClose={() => setDrawerTrain(null)}
      />

      {/* Integrated Live Split-Ticket Finder Drawer */}
      <SplitFinderDrawer
        open={Boolean(splitTrain)}
        train={splitTrain}
        journeyDate={data?.date ?? date ?? todayISO()}
        onBookSplit={handleBookSplit}
        onClose={() => setSplitTrain(null)}
      />

      {/* Multi-step Passenger, GST, Fake Insurance & PhonePe QR Booking Flow */}
      <BookingFlowDrawer
        key={`booking-${bookingSessionId}`}
        open={Boolean(bookingTrain)}
        train={bookingTrain}
        initialClassCode={bookingClass}
        splitOption={bookingSplit}
        journeyDate={data?.date ?? date ?? todayISO()}
        onClose={() => {
          setBookingTrain(null);
          setBookingSplit(null);
        }}
      />
    </div>
  );
}
