"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronDown,
  CircleCheck,
  CircleX,
  Loader2,
  Network,
  PlugZap,
  Radar,
  TrainFront,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { availabilityLabel } from "@/lib/format";
import { stationByCode } from "@/data/stations";
import { useElapsedMs } from "@/hooks/use-elapsed-ms";
import { StatusBadge } from "./status-badge";
import type { SplitSearch } from "./use-split-search";
import type { ProbeResultPayload, StreamEvent } from "@/lib/types";

/* ---- animated count-up / count-down number -------------------------------- */

function useAnimatedNumber(target: number, duration = 650) {
  const reduced = useReducedMotion();
  const [val, setVal] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = target;
    if (from === target) return;
    let raf = 0;
    const dur = reduced ? 0 : duration;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = dur === 0 ? 1 : Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(from + (target - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduced]);

  return val;
}

/* ---- event -> narration for the ARIA live region --------------------------- */

function narrate(ev: StreamEvent, params: SplitSearch["params"]): string {
  switch (ev.type) {
    case "direct_check":
      return `Direct check: train ${ev.payload.trainNo} ${ev.payload.trainName} ${params ? `${params.from} to ${params.to}` : ""} shows ${availabilityLabel(ev.payload.status, ev.payload.count)}.`;
    case "route_graph_loaded":
      return `Route graph loaded: ${ev.payload.stops} downstream stops indexed.`;
    case "quota_filter":
      return `Quota-station filter kept ${ev.payload.candidates.length} junction${ev.payload.candidates.length === 1 ? "" : "s"}, skipped ${ev.payload.skipped} stops.`;
    case "probe_started":
      return `Probing ${ev.payload.station}.`;
    case "probe_result":
      return `Probe ${ev.payload.station}: ${availabilityLabel(ev.payload.status, ev.payload.count)}.`;
    case "pair_match":
      return `Match found: ${ev.payload.leg1.from} to ${ev.payload.leg1.to} plus ${ev.payload.leg2.from} to ${ev.payload.leg2.to}, same train ${ev.payload.leg1.trainNo}.`;
    case "done":
      return "Search complete.";
    case "error":
      return `Search failed: ${ev.payload.message}`;
  }
}

/* ---- one trace step shell --------------------------------------------------- */

function StepShell({
  icon: Icon,
  title,
  children,
  delay = 0,
}: {
  icon: typeof TrainFront;
  title: string;
  children?: React.ReactNode;
  delay?: number;
}) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 26, delay }}
      className="relative flex gap-3 pb-5 last:pb-0"
    >
      <span className="relative z-10 mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-sm">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-semibold leading-5">{title}</p>
        {children && <div className="mt-1.5">{children}</div>}
      </div>
    </motion.li>
  );
}

function SkeletonRow() {
  return (
    <div className="flex items-center gap-3 pb-4">
      <div className="shimmer size-8 shrink-0 rounded-full bg-muted" />
      <div className="flex-1 space-y-1.5">
        <div className="shimmer h-3 w-2/3 rounded bg-muted" />
        <div className="shimmer h-2.5 w-1/3 rounded bg-muted" />
      </div>
    </div>
  );
}

/* ---- probe chip with flip badge -------------------------------------------- */

function ProbeChip({
  code,
  name,
  state,
}: {
  code: string;
  name: string;
  state: "pending" | "probing" | ProbeResultPayload;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className={cn(
        "flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2",
        state === "pending" && "border-border/60 bg-card/50",
        state === "probing" && "border-primary/30 bg-accent/40",
        typeof state !== "string" && "border-border bg-card"
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-secondary-foreground">{code}</span>
        <span className="truncate text-[13px] text-muted-foreground">{name}</span>
      </span>
      <span className="shrink-0">
        {state === "pending" && <span className="dot-breathe inline-block size-2 rounded-full bg-muted-foreground/50" aria-label="queued" />}
        {state === "probing" && <Loader2 className="size-4 animate-spin text-primary" aria-label="probing" />}
        {typeof state !== "string" && (
          <motion.span
            key={state.status}
            initial={{ rotateX: -90, opacity: 0 }}
            animate={{ rotateX: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            style={{ transformPerspective: 300, display: "inline-block" }}
          >
            <StatusBadge status={state.status} count={state.count} size="sm" />
          </motion.span>
        )}
      </span>
    </motion.div>
  );
}

/* ---- call budget meter ------------------------------------------------------ */

function CallBudget({ search }: { search: SplitSearch }) {
  const { phase, naiveCalls, liveCalls, result } = search;
  const stats = result?.stats;
  const naive = phase === "done" ? stats?.naiveCalls ?? naiveCalls : naiveCalls;
  const live = phase === "done" ? stats?.liveCalls ?? liveCalls : liveCalls;
  const cacheHit = stats?.cacheHit ?? false;
  const elapsed = useElapsedMs(search.startedAt, phase === "streaming", stats?.elapsedMs);
  const naiveAnim = useAnimatedNumber(naive, 700);
  const liveAnim = useAnimatedNumber(live, 500);
  const pct = naive > 0 ? Math.max(0, Math.min(100, Math.round((1 - live / naive) * 100))) : 0;
  const pctAnim = useAnimatedNumber(pct, 500);

  return (
    <div className="rounded-xl border border-border/70 bg-secondary/40 p-3.5">
      <div className="flex items-end justify-between gap-2">
        <div className="flex items-baseline gap-2 font-mono">
          <span className="text-2xl font-semibold text-muted-foreground/70 line-through decoration-1">{naiveAnim}</span>
          <span aria-hidden="true" className="text-muted-foreground/50">→</span>
          <span className={cn("text-2xl font-bold tabular-nums", cacheHit || live === 0 ? "text-warning" : "text-success")}>
            {liveAnim}
          </span>
        </div>
        <div className="text-right leading-tight">
          <p className={cn("font-mono text-sm font-bold tabular-nums", pct >= 90 ? "text-success" : "text-foreground")}>
            {pctAnim}% fewer calls
          </p>
          <p className="text-[11px] text-muted-foreground">
            {cacheHit ? "served from cache · 0 live calls" : `${live} of ${naive} potential probes made`}
          </p>
        </div>
      </div>
      <div
        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted-foreground/15"
        role="meter"
        aria-valuenow={live}
        aria-valuemin={0}
        aria-valuemax={naive}
        aria-label={`${live} live calls out of ${naive} naive calls`}
      >
        <motion.div
          className={cn("h-full rounded-full", cacheHit || live === 0 ? "bg-warning" : "bg-success")}
          animate={{ width: `${naive > 0 ? Math.min(100, (live / naive) * 100) : 0}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 22 }}
        />
      </div>
      <p className="mt-2 font-mono text-[11px] text-muted-foreground">
        elapsed {(elapsed / 1000).toFixed(1)}s
      </p>
    </div>
  );
}

/* ---- the trace card ---------------------------------------------------------- */

export function AgentTrace({ search }: { search: SplitSearch }) {
  const { phase, events, params, error, transport } = search;
  /* Default open: the trace stays expanded while streaming AND after the result
     lands, so the reasoning on the left and the train info on the right read side
     by side. The arrow still lets the user collapse it; each search resets to open. */
  const [userExpanded, setUserExpanded] = useState<boolean | null>(null);
  const expanded = userExpanded ?? true;

  const direct = events.find((e) => e.type === "direct_check");
  const routeGraph = events.find((e) => e.type === "route_graph_loaded");
  const quotaFilter = events.find((e) => e.type === "quota_filter");
  const pairs = events.filter((e) => e.type === "pair_match");
  const lastEvent = events[events.length - 1];

  const probeState = useMemo(() => {
    const map = new Map<string, { name: string; state: "pending" | "probing" | ProbeResultPayload }>();
    if (quotaFilter) {
      for (const c of quotaFilter.payload.candidates) {
        map.set(c.code, {
          name: c.name || stationByCode(c.code)?.name || c.code,
          state: "pending",
        });
      }
    }
    for (const ev of events) {
      if (ev.type === "probe_started") {
        const prev = map.get(ev.payload.station);
        map.set(ev.payload.station, {
          name: prev?.name ?? stationByCode(ev.payload.station)?.name ?? ev.payload.station,
          state: "probing",
        });
      }
      if (ev.type === "probe_result") {
        const prev = map.get(ev.payload.station);
        map.set(ev.payload.station, {
          name: prev?.name ?? stationByCode(ev.payload.station)?.name ?? ev.payload.station,
          state: ev.payload,
        });
      }
    }
    return map;
  }, [events, quotaFilter]);

  const narration = lastEvent ? narrate(lastEvent, params) : "";

  const freshBadge = () => {
    if (phase !== "done" || !search.result) return null;
    const s = search.result.stats;
    if (s.cacheHit) {
      const age = Math.round((s.cacheAgeMs ?? 0) / 1000);
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/35 bg-warning/10 px-2.5 py-1 text-[11px] font-semibold text-warning">
          <span className="size-1.5 rounded-full bg-warning" aria-hidden="true" />
          Cached · {age}s ago
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-[11px] font-semibold text-success">
        <span className="dot-breathe size-1.5 rounded-full bg-success" aria-hidden="true" />
        Fresh
      </span>
    );
  };

  return (
    <section
      aria-label="Agent trace"
      className={`rounded-[22px] border border-border/70 bg-card/85 p-4 shadow-lift backdrop-blur-xl sm:p-5${
        /* once the results land, fill the (equalised) column height so the trace
           card and the results start and end on the same lines */
        phase === "done" && expanded ? " h-full" : ""
      }`}
    >
      <div className="sr-only" aria-live="polite" role="status">
        {narration}
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {phase === "streaming" ? (
            <span className="dot-breathe inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              Live
            </span>
          ) : phase === "error" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-danger/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-danger">
              <CircleX className="size-3.5" aria-hidden="true" />
              Failed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-success">
              <CircleCheck className="size-3.5" aria-hidden="true" />
              Done
            </span>
          )}
          <h2 className="font-display text-[15px] font-semibold tracking-tight">Agent trace</h2>
        </div>
        <div className="flex items-center gap-2">
          {freshBadge()}
          <button
            type="button"
            onClick={() => setUserExpanded(!expanded)}
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse agent trace" : "Expand agent trace"}
            className="grid size-7 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <motion.span animate={{ rotate: expanded ? 0 : -90 }} transition={{ duration: 0.2 }}>
              <ChevronDown className="size-4" aria-hidden="true" />
            </motion.span>
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden"
          >
            <ol className="relative mt-4 before:absolute before:left-[15px] before:top-2 before:h-[calc(100%-24px)] before:w-px before:bg-border/70">
              {phase === "streaming" && !direct && !routeGraph && (
                <>
                  <li><SkeletonRow /></li>
                  <li><SkeletonRow /></li>
                  <li><SkeletonRow /></li>
                </>
              )}

              {direct && direct.type === "direct_check" && (
                <StepShell icon={TrainFront} title={`Direct check — ${direct.payload.trainName}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {params?.from} → {params?.to} · {direct.payload.trainNo}
                    </span>
                    <StatusBadge status={direct.payload.status} count={direct.payload.count} size="sm" />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {direct.payload.status === "CNF"
                      ? "Confirmed seats on the direct ticket."
                      : direct.payload.status === "REGRET"
                        ? "Rejected — booking closed for this run."
                        : "Rejected — waitlist too deep to rely on."}
                  </p>
                </StepShell>
              )}

              {routeGraph && routeGraph.type === "route_graph_loaded" && (
                <StepShell icon={Network} title={`${routeGraph.payload.stops} downstream stops indexed`}>
                  <p className="text-xs text-muted-foreground">
                    Route graph for the full run, loaded in one read.
                  </p>
                </StepShell>
              )}

              {quotaFilter && quotaFilter.type === "quota_filter" && (
                <StepShell icon={Radar} title={`Quota-station filter — ${quotaFilter.payload.candidates.length} junctions kept`}>
                  <div className="flex flex-wrap gap-1.5">
                    {quotaFilter.payload.candidates.map((c, i) => (
                      <motion.span
                        key={c.code}
                        initial={{ opacity: 0, y: 6, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ delay: i * 0.13, type: "spring", stiffness: 300, damping: 24 }}
                        className="rounded-full border border-warning/40 bg-warning/8 px-2.5 py-1 font-mono text-[11px] font-semibold text-warning"
                      >
                        {c.code}
                      </motion.span>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {quotaFilter.payload.skipped} non-quota stops skipped — no probes wasted on them.
                  </p>
                </StepShell>
              )}

              {quotaFilter && quotaFilter.type === "quota_filter" && (
                <StepShell
                  icon={Radar}
                  title={`Availability probes${phase === "streaming" ? " — running" : ""}`}
                >
                  <div className="space-y-1.5">
                    {[...probeState.entries()].map(([code, entry]) => (
                      <ProbeChip
                        key={code}
                        code={code}
                        name={entry.name}
                        state={entry.state}
                      />
                    ))}
                  </div>
                </StepShell>
              )}

              {pairs.length > 0 && (
                <StepShell icon={PlugZap} title="Same-train pairing">
                  <div className="space-y-2">
                    {pairs.map((p, i) =>
                      p.type === "pair_match" ? (
                        <motion.div
                          key={`${p.payload.leg1.to}-${i}`}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ type: "spring", stiffness: 260, damping: 26 }}
                          className="rounded-xl border border-success/30 bg-success/6 p-2.5"
                        >
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
                            <span>
                              {p.payload.leg1.from} → <span className="font-semibold text-warning">{p.payload.leg1.to}</span> → {p.payload.leg2.to}
                            </span>
                            <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-success/40 bg-success/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-success">
                              <span className="size-1.5 rounded-full bg-success dot-breathe" aria-hidden="true" />
                              Match
                            </span>
                          </div>
                          <div className="relative mt-2 h-1 overflow-hidden rounded-full bg-muted-foreground/15">
                            <motion.div
                              className="absolute inset-y-0 left-0 w-full rounded-full bg-gradient-to-r from-success/70 to-success"
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{ duration: 0.6, ease: "easeOut" }}
                              style={{ transformOrigin: "left", boxShadow: "0 0 12px var(--success)" }}
                            />
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <StatusBadge status={p.payload.leg1.status} count={p.payload.leg1.count} size="sm" />
                            <StatusBadge status={p.payload.leg2.status} count={p.payload.leg2.count} size="sm" />
                          </div>
                        </motion.div>
                      ) : null
                    )}
                  </div>
                </StepShell>
              )}

              {phase === "done" && search.result && (
                <StepShell icon={CircleCheck} title="Done">
                  <p className="text-xs text-muted-foreground">
                    {search.result.splits.length > 0
                      ? `${search.result.splits.length} split option${search.result.splits.length === 1 ? "" : "s"} found below.`
                      : "No viable split on this run — see the breakdown."}
                    {transport === "snapshot" && " (snapshot API — live stream was unavailable)"}
                  </p>
                </StepShell>
              )}

              {phase === "error" && error && (
                <StepShell icon={CircleX} title="Stopped">
                  <p className="text-xs text-danger">{error.message}</p>
                </StepShell>
              )}
            </ol>

            <div className="mt-2">
              <CallBudget search={search} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!expanded && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span className="font-mono">
            {(() => {
              const live = search.result ? search.result.stats.liveCalls : search.liveCalls;
              return `${live} live call${live === 1 ? "" : "s"}`;
            })()}
            {search.naiveCalls ? ` / ${search.naiveCalls} naive` : ""}
          </span>
          {search.result && (
            <span className="font-mono">{((search.result.stats.elapsedMs ?? 0) / 1000).toFixed(1)}s</span>
          )}
          {search.result?.splits.length ? (
            <span className="font-semibold text-success">{search.result.splits.length} split{search.result.splits.length === 1 ? "" : "s"}</span>
          ) : null}
        </div>
      )}
    </section>
  );
}
