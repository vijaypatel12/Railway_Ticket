"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowLeftRight,
  Check,
  Copy,
  ExternalLink,
  Luggage,
  Share2,
  TriangleAlert,
  X,
} from "lucide-react";
import { JourneyTimeline } from "./journey-timeline";
import { StatusBadge } from "./status-badge";
import { useIsMobile } from "@/hooks/use-mobile";
import { stationByCode } from "@/data/stations";
import {
  buildJourneyText,
  fmtDuration,
  fmtRupees,
  fmtTimeWithDay,
  legDurationMin,
  splitDurationMin,
  quotaLabel,
} from "@/lib/format";
import type { DirectOption, SearchParams, SplitOption } from "@/lib/types";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

function stationName(code: string) {
  return stationByCode(code)?.name ?? code;
}

export function SplitDrawer({
  split,
  direct,
  params,
  stats,
  onClose,
}: {
  split: SplitOption | null;
  direct: DirectOption;
  params: SearchParams;
  stats?: { cacheHit: boolean };
  onClose: () => void;
}) {
  const isMobile = useIsMobile();
  const panelRef = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();
  const open = !!split;

  /* Focus trap + scroll lock + Esc to close */
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const focusables = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [role="slider"], [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);

    (focusables()[0] ?? panel).focus();
    panel.scrollTop = 0;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const f = focusables();
        if (f.length === 0) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    if (!split) return;
    const ok = await copyText(buildJourneyText(split, direct, params));
    if (ok) {
      setCopied(true);
      toast.success("Journey details copied — paste it anywhere");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Couldn't access the clipboard in this browser");
    }
  };

  const onShare = async () => {
    if (!split) return;
    const text = buildJourneyText(split, direct, params);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Book_Ticket_App — split journey", text });
        return;
      } catch {
        /* user dismissed; fall through to copy */
      }
    }
    const ok = await copyText(text);
    if (ok) toast.success("Sharing unavailable here — journey copied instead");
  };

  const fetchedLabel = () => {
    if (!split) return "";
    const age = Date.now() - new Date(split.fetchedAt).getTime();
    if (age < 15_000) return "just now";
    if (age < 60_000) return `${Math.round(age / 1000)}s ago`;
    return `${Math.round(age / 60_000)}m ago`;
  };

  return (
    <AnimatePresence>
      {split && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[3px]"
            aria-hidden="true"
          />
          <motion.div
            key="panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Split journey details: ${split.trainName} via ${split.junction.name}`}
            initial={isMobile ? { y: "100%" } : { x: "100%" }}
            animate={isMobile ? { y: 0 } : { x: 0 }}
            exit={isMobile ? { y: "100%" } : { x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 34 }}
            drag={isMobile ? "y" : false}
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.55 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) onClose();
            }}
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-[28px] border border-border bg-card shadow-lift sm:inset-y-0 sm:right-0 sm:left-auto sm:max-h-none sm:w-[27rem] sm:rounded-t-none sm:rounded-l-[28px] sm:border-l sm:border-y-0 sm:border-r-0"
          >
            {/* mobile drag handle (also the drag affordance) */}
            <div
              className="flex shrink-0 cursor-grab touch-none justify-center py-3 sm:hidden"
              onPointerDown={(e) => dragControls.start(e)}
              aria-hidden="true"
            >
              <span className="h-1 w-10 rounded-full bg-muted-foreground/30" />
            </div>

            <div className="flex shrink-0 items-start justify-between gap-3 px-5 pb-3 pt-3 sm:px-6 sm:pt-6">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-success/40 bg-success/12 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-success">
                  <ArrowLeftRight className="size-3" aria-hidden="true" />
                  Same train · 0 changes
                </span>
                <h2 className="mt-2 font-display text-lg font-semibold leading-tight tracking-tight">
                  {split.trainName}
                </h2>
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  {split.trainNo} · {stationName(split.legs[0].from)} ({split.legs[0].from}) →{" "}
                  {stationName(split.junction.code)} ({split.junction.code}) → {stationName(split.legs[1].to)} (
                  {split.legs[1].to})
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close split details"
                className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-secondary/50 text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="size-4.5" aria-hidden="true" />
              </button>
            </div>

            <div className="scroll-thin flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
              <JourneyTimeline split={split} />

              {/* What you will do */}
              <section aria-label="What you will do" className="mt-5 rounded-2xl border border-warning/35 bg-warning/8 p-4">
                <h3 className="flex items-center gap-2 text-[13.5px] font-semibold">
                  <Luggage className="size-4 text-warning" aria-hidden="true" />
                  What you will do
                </h3>
                <ol className="mt-3 space-y-2.5">
                  {[
                    `Board train ${split.trainNo} at ${stationName(split.legs[0].from)} (${split.legs[0].departTime}) — your Leg 1 berth.`,
                    `At ${fmtTimeWithDay(split.legs[0].arriveTime, split.legs[0].arriveDayOffset)} the train reaches ${stationName(split.junction.code)}. Step across to your Leg 2 berth — the halt is ${split.junction.haltMin} minutes.`,
                    `Stay on the same train. Your luggage moves with you, and you never leave the platform. Arrive ${stationName(split.legs[1].to)} at ${fmtTimeWithDay(split.legs[1].arriveTime, split.legs[1].arriveDayOffset)}.`,
                  ].map((t, i) => (
                    <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-foreground/90">
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-warning/15 font-mono text-[10px] font-bold text-warning">
                        {i + 1}
                      </span>
                      {t}
                    </li>
                  ))}
                </ol>
                <p className="mt-3 border-t border-warning/20 pt-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
                  Honest detail: you change seats at the junction — same train, two tickets, one arrival.
                </p>
              </section>

              {/* Per-leg availability */}
              <section aria-label="Legs" className="mt-5 space-y-2.5">
                {split.legs.map((leg, i) => (
                  <div key={i} className="rounded-2xl border border-border/70 bg-secondary/25 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Leg {i + 1}
                      </p>
                      <StatusBadge status={leg.status} count={leg.count} size="md" />
                    </div>
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 font-mono text-[13px]">
                      <span className="font-semibold">
                        {leg.from} {fmtTimeWithDay(leg.departTime, leg.departDayOffset)}
                      </span>
                      <span aria-hidden="true" className="text-muted-foreground">→</span>
                      <span className="font-semibold">
                        {leg.to} {fmtTimeWithDay(leg.arriveTime, leg.arriveDayOffset)}
                      </span>
                      <span className="ml-auto rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        {fmtDuration(legDurationMin(leg))}
                      </span>
                    </div>
                    <p className="mt-1.5 font-mono text-[12px] text-muted-foreground">
                      fare {fmtRupees(leg.fare)} · {params.class} · {quotaLabel(params.quota).short}
                    </p>
                  </div>
                ))}
              </section>

              {/* Fare breakdown */}
              <section aria-label="Fare breakdown" className="mt-5 rounded-2xl border border-border/70 p-4">
                <h3 className="text-[13.5px] font-semibold">Fare breakdown</h3>
                <dl className="mt-2.5 space-y-1.5 font-mono text-[13px]">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Leg 1 ({split.legs[0].from}→{split.legs[0].to})</dt>
                    <dd>{fmtRupees(split.legs[0].fare)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Leg 2 ({split.legs[1].from}→{split.legs[1].to})</dt>
                    <dd>{fmtRupees(split.legs[1].fare)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-border/60 pt-2 text-[14.5px] font-bold">
                    <dt>Total ({params.class} · {quotaLabel(params.quota).short})</dt>
                    <dd className="text-success">{fmtRupees(split.totalFare)}</dd>
                  </div>
                  <div className="flex justify-between text-[12px] text-muted-foreground">
                    <dt>Direct fare for comparison</dt>
                    <dd>{fmtRupees(direct.fare)} ({split.totalFare >= direct.fare ? `+${fmtRupees(split.totalFare - direct.fare).slice(1)}` : `-${fmtRupees(direct.fare - split.totalFare).slice(1)}`})</dd>
                  </div>
                </dl>
                <p className="mt-2.5 text-[11px] leading-relaxed text-muted-foreground">
                  Two tickets means two reservations; IRCTC applies its usual convenience fee per ticket at checkout.
                  {params.quota === "TQ"
                    ? " Tatkal fares carry the premium surcharge, and the quota only opens the day before travel."
                    : params.quota === "LD"
                      ? " Ladies quota requires at least one female passenger in each booking."
                      : ""}
                </p>
              </section>

              <p className="mt-3 font-mono text-[11px] text-muted-foreground">
                total duration {fmtDuration(splitDurationMin(split))} · data fetched {fetchedLabel()}
                {stats?.cacheHit ? " · cached" : " · fresh"}
              </p>

              <p className="mt-3 flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/8 px-3 py-2.5 text-[11.5px] leading-relaxed text-foreground/85">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
                Availability can change before you book. Re-check both legs on IRCTC — nothing is held or locked
                by this search.
              </p>
            </div>

            {/* Actions */}
            <div className="shrink-0 border-t border-border/70 bg-card/95 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-6">
              <a
                href="https://www.irctc.co.in/nget/train-search"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[14px] font-semibold text-primary-foreground shadow-[0_10px_24px_-10px_var(--primary)] transition-[filter] hover:brightness-110"
              >
                Continue on IRCTC
                <ExternalLink className="size-4" aria-hidden="true" />
              </a>
              <p className="mt-1.5 text-center text-[10.5px] text-muted-foreground">
                Opens irctc.co.in in a new tab — we never handle payments
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onCopy}
                  className="flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-card text-[13px] font-medium transition-colors hover:bg-secondary/60"
                >
                  {copied ? (
                    <Check className="size-4 text-success" aria-hidden="true" />
                  ) : (
                    <Copy className="size-4" aria-hidden="true" />
                  )}
                  {copied ? "Copied" : "Copy details"}
                </button>
                <button
                  type="button"
                  onClick={onShare}
                  className="flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-card text-[13px] font-medium transition-colors hover:bg-secondary/60"
                >
                  <Share2 className="size-4" aria-hidden="true" />
                  Share
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
