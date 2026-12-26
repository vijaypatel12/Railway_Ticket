"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Pause, Play, TrainFront } from "lucide-react";
import { absMinutes, fmtDuration, fmtTimeWithDay, legDurationMin, toHM, dayLabel } from "@/lib/format";
import type { SplitOption } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Large scrubbable journey timeline: the train marker can be dragged (pointer
 * or arrow keys) across BPL -> NK -> CSMT, or played. Time labels carry day
 * offsets and the halt at the junction is drawn to scale.
 */
export function JourneyTimeline({ split }: { split: SplitOption }) {
  const [l1, l2] = split.legs;
  const reduced = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(0); // 0..1
  const [dragging, setDragging] = useState(false);
  const [playing, setPlaying] = useState(false);
  const playRaf = useRef(0);
  const lastTs = useRef(0);

  const dep1 = absMinutes(l1.departTime, l1.departDayOffset);
  const arrJ = absMinutes(l1.arriveTime, l1.arriveDayOffset);
  const depJ = absMinutes(l2.departTime, l2.departDayOffset);
  const arr2 = absMinutes(l2.arriveTime, l2.arriveDayOffset);
  const total = Math.max(1, arr2 - dep1);
  const halt = depJ - arrJ;
  const pJ = (arrJ - dep1) / total;
  const pDepJ = (depJ - dep1) / total;

  const clamp = (p: number) => Math.max(0, Math.min(1, p));

  const posFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return clamp((clientX - rect.left) / rect.width);
  };

  useEffect(() => {
    if (!playing || reduced) return;
    lastTs.current = performance.now();
    const tick = (ts: number) => {
      const dt = ts - lastTs.current;
      lastTs.current = ts;
      setPos((p) => {
        const next = p + dt / 7000;
        if (next >= 1) {
          setPlaying(false);
          return 1;
        }
        return next;
      });
      playRaf.current = requestAnimationFrame(tick);
    };
    playRaf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(playRaf.current);
  }, [playing, reduced]);

  const curMin = dep1 + pos * total;
  const curHM = toHM(curMin);
  const curDay = Math.floor(curMin / 1440) - l1.departDayOffset; // relative to leg-1 depart day
  const nearStation = pos < pJ * 0.98 ? `${l1.from} → ${l1.to}` : pos < Math.min(1, pDepJ + 0.03) ? `${l1.to} halt` : `${l2.from} → ${l2.to}`;

  const markerLeft = `${pos * 100}%`;
  const p1 = pJ;
  const p2 = pDepJ;

  return (
    <div className="rounded-2xl border border-border/70 bg-secondary/30 p-3.5 pb-2">
      <div className="mb-1 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Journey · drag to scrub
        </p>
        {!reduced && (
          <button
            type="button"
            onClick={() => {
              if (pos >= 1) setPos(0);
              setPlaying((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            aria-label={playing ? "Pause journey animation" : "Play journey animation"}
          >
            {playing ? <Pause className="size-3" aria-hidden="true" /> : <Play className="size-3" aria-hidden="true" />}
            {playing ? "Pause" : "Play"}
          </button>
        )}
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Train position on the journey timeline"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.round(pos * total)}
        aria-valuetext={`${curHM}${dayLabel(curDay + l1.departDayOffset) ? ` (+${curDay + l1.departDayOffset})` : ""}, leg ${nearStation}`}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            setPos((p) => clamp(p + 15 / total));
          } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            setPos((p) => clamp(p - 15 / total));
          } else if (e.key === "Home") {
            e.preventDefault();
            setPos(0);
          } else if (e.key === "End") {
            e.preventDefault();
            setPos(1);
          }
        }}
        onPointerDown={(e) => {
          setDragging(true);
          setPlaying(false);
          setPos(posFromClientX(e.clientX));
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (dragging) setPos(posFromClientX(e.clientX));
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        className="relative h-[122px] cursor-pointer touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-ring/60 rounded-xl"
      >
        {/* station codes */}
        <span className="absolute left-0 top-0 -translate-x-0 font-mono text-[12px] font-bold text-foreground">{l1.from}</span>
        <span className="absolute top-0 -translate-x-1/2 font-mono text-[12px] font-bold text-warning" style={{ left: `${p1 * 100}%` }}>
          {l1.to}
        </span>
        <span className="absolute right-0 top-0 translate-x-0 font-mono text-[12px] font-bold text-foreground">{l2.to}</span>

        {/* leg durations */}
        <span className="absolute top-[24px] -translate-x-1/2 font-mono text-[10px] text-muted-foreground" style={{ left: `${p1 * 50}%` }}>
          {fmtDuration(legDurationMin(l1))}
        </span>
        <span className="absolute top-[24px] -translate-x-1/2 font-mono text-[10px] text-muted-foreground" style={{ left: `${(p2 + 1) * 50}%` }}>
          {fmtDuration(legDurationMin(l2))}
        </span>

        {/* track */}
        <div className="absolute left-0 right-0 top-[64px] h-1.5 rounded-full bg-muted-foreground/15" />
        <div
          className="absolute top-[64px] h-1.5 rounded-full bg-success/80"
          style={{ left: 0, width: `${p1 * 100}%` }}
        />
        <div
          className="absolute top-[62px] h-2 rounded-full bg-warning"
          style={{ left: `${p1 * 100}%`, width: `${Math.max(0.8, (p2 - p1) * 100)}%` }}
        />
        <div
          className="absolute top-[64px] h-1.5 rounded-full bg-success"
          style={{ left: `${p2 * 100}%`, width: `${(1 - p2) * 100}%` }}
        />

        {/* nodes */}
        <span className="absolute top-[67px] size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground ring-4 ring-secondary/30" style={{ left: "0%" }} />
        <span
          className="absolute top-[67px] size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-warning ring-4 ring-warning/25"
          style={{ left: `${p1 * 100}%` }}
        />
        <span className="absolute top-[67px] size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground ring-4 ring-secondary/30" style={{ left: "100%" }} />

        {/* times under nodes */}
        <span className="absolute left-0 top-[82px] font-mono text-[10.5px] text-muted-foreground">
          {fmtTimeWithDay(l1.departTime, l1.departDayOffset)}
        </span>
        <span className="absolute top-[82px] -translate-x-1/2 font-mono text-[10.5px] font-semibold text-warning" style={{ left: `${p1 * 100}%` }}>
          {fmtTimeWithDay(l1.arriveTime, l1.arriveDayOffset)} · {halt}m halt
        </span>
        <span className="absolute right-0 top-[82px] text-right font-mono text-[10.5px] text-muted-foreground">
          {fmtTimeWithDay(l2.arriveTime, l2.arriveDayOffset)}
        </span>

        {/* the train marker */}
        <motion.div
          className={cn(
            "absolute top-[67px] z-10 -translate-x-1/2 -translate-y-1/2",
            "grid size-8 place-items-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-[0_0_16px_-2px_var(--primary)]"
          )}
          style={{ left: markerLeft }}
          animate={{ scale: dragging ? 1.15 : 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
        >
          <TrainFront className="size-4" aria-hidden="true" />
        </motion.div>

        {/* current time bubble (hidden at the exact endpoints to avoid stacking) */}
        <span
          className={cn(
            "absolute top-[102px] z-10 -translate-x-1/2 rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-foreground shadow-sm transition-opacity",
            pos > 0.004 && pos < 0.996 ? (dragging || playing ? "opacity-100" : "opacity-75") : "opacity-0"
          )}
          style={{ left: markerLeft }}
        >
          {curHM}
          {curDay > 0 ? <span className="ml-1 text-warning">+{curDay}</span> : null}
        </span>
      </div>
    </div>
  );
}
