"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  CalendarCheck2,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  FileSpreadsheet,
  Info,
  MapPin,
  ReceiptIndianRupee,
  ShieldCheck,
  TrainFront,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDate, fmtDuration, fmtRupees } from "@/lib/format";
import {
  CHART_TYPE_LABELS,
  DAY_FULL_NAMES,
  PAYMENT_METHODS,
  QUOTA_META,
  RAILWAY_BOOKING_CRITERIA,
  REFUND_SLABS,
} from "@/lib/rail-rules";
import type { ClassFareDetail, TrainSearchEntry } from "@/lib/train-catalog";

type DrawerTab = "fare" | "chart" | "route" | "rules";

export function TrainDetailDrawer({
  train,
  selectedClassCode,
  initialTab = "fare",
  selectedDate,
  onSelectDate,
  onStartBooking,
  onClose,
}: {
  train: TrainSearchEntry | null;
  selectedClassCode?: string;
  initialTab?: DrawerTab;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  onStartBooking?: (train: TrainSearchEntry, classCode?: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<DrawerTab>(initialTab);
  const [activeClassCode, setActiveClassCode] = useState<string>(
    selectedClassCode ?? ""
  );
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!train) return;
    panelRef.current?.scrollTo({ top: 0 });
  }, [train]);

  useEffect(() => {
    if (!train) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [train, onClose]);

  const activeClass: ClassFareDetail | undefined =
    train?.classes.find((c) => c.code === activeClassCode) ?? train?.classes[0];

  const copySummary = async () => {
    if (!train || !activeClass) return;
    const runningNames = train.runsDays.map((d) => DAY_FULL_NAMES[d].slice(0, 3)).join(", ");
    const text = [
      `${train.trainNo} ${train.trainName} (${train.type})`,
      `${train.fromName} (${train.from}) ${train.departTime12} → ${train.toName} (${train.to}) ${train.arriveTime12}${train.arriveDayOffset > 0 ? ` (+${train.arriveDayOffset}d)` : ""}`,
      `Date: ${fmtDate(selectedDate)} · Runs: ${runningNames}`,
      `Duration: ${fmtDuration(train.durationMin)} · Distance: ${train.distanceKm} km`,
      `Class: ${activeClass.name} (${activeClass.code}) · Quota: ${train.quota}`,
      `Ticket Fare: ${fmtRupees(activeClass.totalFare)} (UPI Total incl. fee: ₹${activeClass.totalWithUPI.toFixed(2)})`,
      `Chart: ${CHART_TYPE_LABELS[train.chart.type].badge} · 1st Chart: ${train.chart.firstChartTime} · Final: ${train.chart.secondChartTime}`,
      "",
      "All Class Fares:",
      ...train.classes.map(
        (c) => `  ${c.code} (${c.shortName}): ${fmtRupees(c.totalFare)} [${c.status}${c.count != null ? ` ${c.count}` : ""}]`
      ),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Train fare & chart details copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <AnimatePresence>
      {train && (
        <>
          <motion.div
            key="train-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[3px]"
            aria-hidden="true"
          />
          <motion.div
            key="train-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`${train.trainNo} ${train.trainName} details`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-border bg-card shadow-lift"
          >
            {/* Header */}
            <div className="shrink-0 bg-[#114b9e] px-5 pb-4 pt-5 text-white dark:bg-[#0d2d57]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-white/20 px-2 py-0.5 font-mono text-[12px] font-bold">
                      {train.trainNo}
                    </span>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-medium">
                      {train.type}
                    </span>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-medium">
                      {train.quota} Quota
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-lg font-bold leading-snug sm:text-xl">
                    {train.trainName}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-white/85">
                    {train.from} ({train.departTime12}) → {train.to} ({train.arriveTime12}
                    {train.arriveDayOffset > 0 ? ` +${train.arriveDayOffset}` : ""}) ·{" "}
                    {fmtDuration(train.durationMin)} · {train.distanceKm} km
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close train details"
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                >
                  <X className="size-4.5" aria-hidden="true" />
                </button>
              </div>

              {/* Drawer tabs */}
              <div className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-black/20 p-1">
                {(
                  [
                    { id: "fare", label: "Fare", icon: ReceiptIndianRupee },
                    { id: "chart", label: "Chart", icon: FileSpreadsheet },
                    { id: "route", label: "Route", icon: MapPin },
                    { id: "rules", label: "Rules", icon: ShieldCheck },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={cn(
                        "flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11.5px] font-semibold transition-all",
                        active
                          ? "bg-white text-[#114b9e] shadow-sm dark:bg-card dark:text-foreground"
                          : "text-white/80 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Body */}
            <div ref={panelRef} className="scroll-thin flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              {tab === "fare" && activeClass && (
                <div className="space-y-4">
                  {/* Class selector pills */}
                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Select class to inspect fare & payment breakup
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {train.classes.map((c) => {
                        const active = c.code === activeClass.code;
                        return (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => setActiveClassCode(c.code)}
                            className={cn(
                              "rounded-xl border px-3 py-1.5 text-left transition-all",
                              active
                                ? "border-[#114b9e] bg-[#e8f1ff] text-[#0f3f88] ring-1 ring-[#114b9e]/30 dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-200"
                                : "border-border bg-secondary/40 text-foreground hover:border-primary/40"
                            )}
                          >
                            <span className="font-mono text-[12px] font-bold">{c.code}</span>
                            <span className="ml-1.5 font-mono text-[12px]">{fmtRupees(c.totalFare)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Detailed itemized fare breakup */}
                  <div className="rounded-2xl border border-border bg-secondary/20 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-[15px] font-semibold">
                          {activeClass.name} ({activeClass.code})
                        </h3>
                        <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                          {activeClass.berthLayout}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold",
                          !train.runsOnSelectedDate || activeClass.status === "REGRET"
                            ? "border-border bg-muted text-muted-foreground"
                            : activeClass.status === "CNF"
                              ? "border-success/35 bg-success/10 text-success"
                              : activeClass.status === "RAC"
                                ? "border-warning/35 bg-warning/10 text-warning"
                                : "border-danger/30 bg-danger/10 text-danger"
                        )}
                      >
                        {!train.runsOnSelectedDate
                          ? "NOT RUNNING"
                          : `${activeClass.status}${activeClass.count != null ? ` ${activeClass.count}` : ""}`}
                      </span>
                    </div>

                    <dl className="mt-3.5 space-y-2 border-t border-border/70 pt-3 font-mono text-[13px]">
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">Base Fare ({train.distanceKm} km)</dt>
                        <dd>{fmtRupees(activeClass.baseFare)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">Reservation Charge</dt>
                        <dd>{fmtRupees(activeClass.reservationCharge)}</dd>
                      </div>
                      {activeClass.superfastCharge > 0 && (
                        <div className="flex justify-between">
                          <dt className="font-sans text-muted-foreground">Superfast Surcharge</dt>
                          <dd>{fmtRupees(activeClass.superfastCharge)}</dd>
                        </div>
                      )}
                      {activeClass.cateringCharge > 0 && (
                        <div className="flex justify-between">
                          <dt className="font-sans text-muted-foreground">Onboard Catering Charge</dt>
                          <dd>{fmtRupees(activeClass.cateringCharge)}</dd>
                        </div>
                      )}
                      {activeClass.dynamicCharge > 0 && (
                        <div className="flex justify-between text-warning">
                          <dt className="font-sans">Dynamic Flexi-Fare Surge</dt>
                          <dd>+{fmtRupees(activeClass.dynamicCharge)}</dd>
                        </div>
                      )}
                      {activeClass.tatkalCharge > 0 && (
                        <div className="flex justify-between text-warning">
                          <dt className="font-sans">
                            {train.quota === "PT" ? "Premium Tatkal" : "Tatkal"} Charge
                          </dt>
                          <dd>+{fmtRupees(activeClass.tatkalCharge)}</dd>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">
                          GST ({activeClass.isAC ? "5% on AC" : "0% exempt Non-AC"})
                        </dt>
                        <dd>{fmtRupees(activeClass.gst)}</dd>
                      </div>
                      <div className="flex justify-between border-t border-border/70 pt-2 text-[14px] font-bold">
                        <dt className="font-sans">Ticket Fare (Per Passenger)</dt>
                        <dd>{fmtRupees(activeClass.totalFare)}</dd>
                      </div>
                      <div className="flex justify-between text-[12px] text-muted-foreground">
                        <dt className="font-sans">IRCTC Convenience Fee (UPI / Card)</dt>
                        <dd>
                          ₹{activeClass.convenienceFeeUPI.toFixed(2)} / ₹
                          {activeClass.convenienceFeeCard.toFixed(2)}
                        </dd>
                      </div>
                      <div className="flex justify-between text-[12px] text-muted-foreground">
                        <dt className="font-sans">Optional Travel Insurance</dt>
                        <dd>₹{activeClass.insuranceFee.toFixed(2)}</dd>
                      </div>
                      <div className="flex justify-between rounded-xl bg-success/10 px-3 py-2 text-[14.5px] font-bold text-success">
                        <dt className="font-sans">Total Payable via UPI</dt>
                        <dd>₹{activeClass.totalWithUPI.toFixed(2)}</dd>
                      </div>
                    </dl>
                    <p className="mt-2.5 text-[11px] text-muted-foreground">
                      Tatkal opens: <strong className="text-foreground">{activeClass.tatkalOpen}</strong> · Quota rule:{" "}
                      {QUOTA_META[train.quota].rule}
                    </p>
                  </div>

                  {/* All Classes Comparison Table */}
                  <div className="overflow-hidden rounded-2xl border border-border">
                    <div className="bg-secondary/50 px-4 py-2.5 text-[12px] font-semibold">
                      All Classes Fare Comparison ({train.quota} Quota)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="border-b border-border/70 text-[11px] uppercase tracking-wider text-muted-foreground">
                          <tr>
                            <th className="px-3.5 py-2">Class</th>
                            <th className="px-3 py-2 text-right">Base+Chg</th>
                            <th className="px-3 py-2 text-right">GST</th>
                            <th className="px-3 py-2 text-right">Ticket</th>
                            <th className="px-3.5 py-2 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50 font-mono">
                          {train.classes.map((c) => (
                            <tr
                              key={c.code}
                              onClick={() => setActiveClassCode(c.code)}
                              className={cn(
                                "cursor-pointer transition-colors hover:bg-accent/40",
                                c.code === activeClass.code && "bg-[#e8f1ff]/50 dark:bg-sky-500/10"
                              )}
                            >
                              <td className="px-3.5 py-2 font-sans">
                                <span className="font-mono font-bold">{c.code}</span>{" "}
                                <span className="text-muted-foreground">{c.shortName}</span>
                              </td>
                              <td className="px-3 py-2 text-right">
                                {fmtRupees(c.totalFare - c.gst)}
                              </td>
                              <td className="px-3 py-2 text-right text-muted-foreground">
                                {fmtRupees(c.gst)}
                              </td>
                              <td className="px-3 py-2 text-right font-bold">
                                {fmtRupees(c.totalFare)}
                              </td>
                              <td className="px-3.5 py-2 text-right text-[11px] font-bold">
                                {!train.runsOnSelectedDate
                                  ? "—"
                                  : `${c.status}${c.count != null ? ` ${c.count}` : ""}`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Payment Methods */}
                  <div className="rounded-2xl border border-border p-4">
                    <h3 className="flex items-center gap-2 text-[13.5px] font-semibold">
                      <CreditCard className="size-4 text-primary" aria-hidden="true" />
                      Payment Options & Charges (IRCTC)
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {PAYMENT_METHODS.map((pm) => (
                        <div
                          key={pm.method}
                          className="rounded-xl border border-border/60 bg-secondary/25 px-3 py-2.5 text-[12px]"
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold">
                            <span>{pm.method}</span>
                            <span className="text-[10.5px] font-medium text-success">
                              {pm.settlementTime}
                            </span>
                          </div>
                          <p className="mt-0.5 text-muted-foreground">{pm.gatewayFee}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground/85">
                            Refund time on cancel: {pm.refundTime}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === "chart" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-primary/25 bg-accent/35 p-4">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="size-4 text-primary" aria-hidden="true" />
                      <h3 className="text-[14px] font-semibold">
                        Chart Type: {CHART_TYPE_LABELS[train.chart.type].badge}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
                      {CHART_TYPE_LABELS[train.chart.type].shortDesc}
                    </p>
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[11.5px] font-semibold">
                      Status for {fmtDate(selectedDate)}: {train.chart.chartStatusLabel}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-border bg-secondary/20 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        1st Reservation Chart
                      </p>
                      <p className="mt-1 font-mono text-[14px] font-bold text-foreground">
                        {train.chart.firstChartTime}
                      </p>
                      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                        {train.chart.firstChartRule}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-secondary/20 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        2nd / Final Chart
                      </p>
                      <p className="mt-1 font-mono text-[14px] font-bold text-foreground">
                        {train.chart.secondChartTime}
                      </p>
                      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                        {train.chart.secondChartRule}
                      </p>
                    </div>
                  </div>

                  {/* Running Days & Next Available Dates */}
                  <div className="rounded-2xl border border-border p-4">
                    <h3 className="flex items-center gap-2 text-[13.5px] font-semibold">
                      <CalendarCheck2 className="size-4 text-primary" aria-hidden="true" />
                      Running Days & Next Available Dates
                    </h3>
                    <p className="mt-1 text-[12px] text-muted-foreground">
                      Runs from <strong>{train.fromName}</strong> on:{" "}
                      <span className="font-medium text-foreground">
                        {train.runsDays.map((d) => DAY_FULL_NAMES[d]).join(", ")}
                      </span>
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {train.nextRunningDates.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            onSelectDate(d);
                            onClose();
                          }}
                          className={cn(
                            "rounded-full border px-3 py-1.5 font-mono text-[12px] font-semibold transition-colors",
                            d === selectedDate
                              ? "border-[#114b9e] bg-[#e8f1ff] text-[#0f3f88] dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-200"
                              : "border-border bg-secondary/40 hover:border-primary/40 hover:bg-accent/50"
                          )}
                        >
                          {fmtDate(d)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {train.coachComposition && (
                    <div className="rounded-2xl border border-border p-4">
                      <h3 className="flex items-center gap-2 text-[13.5px] font-semibold">
                        <TrainFront className="size-4 text-primary" aria-hidden="true" />
                        Coach Composition (Rake Layout)
                      </h3>
                      <p className="mt-2 break-words rounded-xl bg-secondary/50 px-3 py-2 font-mono text-[11.5px] leading-relaxed text-foreground">
                        {train.coachComposition}
                      </p>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        S = Sleeper · M = 3E Economy · B = 3A · A = 2A · H = 1A · C = CC · E = EC · PC = Pantry
                      </p>
                    </div>
                  )}
                </div>
              )}

              {tab === "route" && (
                <div>
                  <p className="mb-3 text-[12px] text-muted-foreground">
                    Highlighted stops show your selected segment ({train.from} → {train.to}). Stops marked{" "}
                    <span className="font-semibold text-warning">Quota</span> hold major charting/reservation pools.
                  </p>
                  <div className="relative space-y-0 before:absolute before:left-[18px] before:top-3 before:bottom-3 before:w-0.5 before:bg-border">
                    {train.schedule.map((st, idx) => (
                      <div
                        key={`${st.code}-${idx}`}
                        className={cn(
                          "relative flex items-start gap-3 py-2.5 pl-1 pr-2 rounded-xl",
                          (st.isFrom || st.isTo) && "bg-[#e8f1ff]/70 dark:bg-sky-500/15"
                        )}
                      >
                        <span
                          className={cn(
                            "relative z-10 mt-1 grid size-7 shrink-0 place-items-center rounded-full border-2 text-[9px] font-bold",
                            st.isFrom || st.isTo
                              ? "border-[#114b9e] bg-[#114b9e] text-white dark:border-sky-400 dark:bg-sky-500"
                              : st.inSegment
                                ? "border-primary bg-card text-primary"
                                : "border-border bg-card text-muted-foreground"
                          )}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-[13.5px]">{st.name}</span>
                            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10.5px] font-bold">
                              {st.code}
                            </span>
                            {st.isFrom && (
                              <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                                Boarding
                              </span>
                            )}
                            {st.isTo && (
                              <span className="rounded-full bg-danger/15 px-2 py-0.5 text-[10px] font-bold text-danger">
                                Destination
                              </span>
                            )}
                            {st.isQuotaJunction && !st.isFrom && !st.isTo && (
                              <span className="rounded-full border border-warning/35 bg-warning/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-warning">
                                Quota
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[11px] text-muted-foreground">
                            <span>Arr: {st.arrTime ?? "Source"}</span>
                            <span>Dep: {st.depTime ?? "Terminus"}</span>
                            <span>Halt: {st.haltMin}m</span>
                            <span>{st.km} km</span>
                            <span>PF {st.platform}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "rules" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-border p-4">
                    <h3 className="flex items-center gap-2 text-[13.5px] font-semibold">
                      <Info className="size-4 text-primary" aria-hidden="true" />
                      Indian Railways Ticket Booking Criteria
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {RAILWAY_BOOKING_CRITERIA.map((item) => (
                        <div
                          key={item.title}
                          className="rounded-xl border border-border/60 bg-secondary/20 px-3 py-2.5 text-[12px]"
                        >
                          <p className="font-semibold text-foreground">{item.title}</p>
                          <p className="mt-0.5 leading-relaxed text-muted-foreground">{item.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-border">
                    <div className="bg-secondary/50 px-4 py-2.5 text-[12px] font-semibold">
                      Cancellation & Refund Slabs
                    </div>
                    <div className="divide-y divide-border/50 text-[12px]">
                      {REFUND_SLABS.map((slab) => (
                        <div key={slab.window} className="p-3">
                          <p className="font-semibold text-foreground">{slab.window}</p>
                          <div className="mt-1 grid gap-1 sm:grid-cols-2">
                            <p className="text-muted-foreground">
                              <strong className="text-foreground">Non-AC:</strong> {slab.nonAC}
                            </p>
                            <p className="text-muted-foreground">
                              <strong className="text-foreground">AC:</strong> {slab.ac}
                            </p>
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground/85">{slab.note}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="shrink-0 border-t border-border/70 bg-card px-5 py-3.5 sm:px-6">
              <div className="flex gap-2">
                {onStartBooking && (
                  <button
                    type="button"
                    onClick={() => onStartBooking(train, activeClass?.code)}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#d85046] px-3 text-[13px] font-bold text-white shadow-sm transition-all hover:brightness-110"
                  >
                    Book Ticket (Add Passengers &amp; QR Pay)
                  </button>
                )}
                <a
                  href="https://www.irctc.co.in/nget/train-search"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open official IRCTC website"
                  className={cn(
                    "flex h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-[12.5px] font-semibold transition-colors hover:bg-secondary/60",
                    !onStartBooking && "flex-1 bg-[#114b9e] text-white border-transparent hover:brightness-110"
                  )}
                >
                  IRCTC
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={copySummary}
                  aria-label="Copy fare details"
                  className="flex h-11 items-center justify-center gap-1 rounded-xl border border-border bg-card px-3 text-[12.5px] font-medium transition-colors hover:bg-secondary/60"
                >
                  {copied ? (
                    <Check className="size-4 text-success" aria-hidden="true" />
                  ) : (
                    <Copy className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="mt-1.5 text-center text-[10.5px] text-muted-foreground">
                In-app flow is a demo simulator (fake insurance &amp; demo PNR). Verify live fare on irctc.co.in.
              </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
