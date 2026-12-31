"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

interface Metric {
  num: number;
  suffix?: string;
  label: string;
  accent?: boolean;
}

const METRICS: Metric[] = [
  { num: 96, suffix: "%", label: "fewer availability calls than naive probing", accent: true },
  { num: 118, label: "downstream stops read in a single pass" },
  { num: 0, label: "forced bookings — search and compare freely" },
  { num: 1, label: "train, end to end — you never change trains" },
];

const CELL_BORDERS = [
  "border-b border-r sm:border-b-0",
  "border-b sm:border-b-0 sm:border-r",
  "border-r",
  "",
];

function CountUp({ target, suffix = "" }: { target: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduced = useReducedMotion();
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (!inView || reduced || target === 0) return;
    let raf = 0;
    const duration = 900;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(eased * target));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduced, target]);

  const display = reduced || target === 0 ? target : val;

  return (
    <span ref={ref}>
      {display}
      {suffix}
    </span>
  );
}

export function StatsBand() {
  const reduced = useReducedMotion();

  return (
    <section
      aria-label="Sandbox engine statistics"
      className="mx-auto mt-8 w-full max-w-6xl px-4 pb-2 sm:mt-10 sm:px-6"
      style={{ contentVisibility: "auto", containIntrinsicSize: "300px" }}
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 200, damping: 26 }}
        className="overflow-hidden rounded-[22px] border border-border/75 bg-card/75 px-4 py-4 shadow-sm backdrop-blur sm:px-6"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4">
          {METRICS.map((m, i) => (
            <motion.div
              key={m.label}
              whileHover={reduced ? undefined : { y: -2 }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
              className={cn(
                "rounded-xl border-border/60 px-2.5 py-2.5 transition-colors hover:bg-secondary/35 sm:px-4 sm:py-3",
                CELL_BORDERS[i]
              )}
            >
              <p
                className={cn(
                  "font-display text-2xl font-bold tracking-tight sm:text-3xl",
                  m.accent ? "text-success" : "text-foreground"
                )}
              >
                <CountUp target={m.num} suffix={m.suffix} />
              </p>
              <p className="mt-1 text-[11.5px] leading-snug text-muted-foreground">{m.label}</p>
            </motion.div>
          ))}
        </div>

        <p className="mt-3 border-t border-border/60 pt-2.5 font-mono text-[10.5px] leading-relaxed text-muted-foreground/80">
          Figures from the 12138 Punjab Mail sandbox run (Bhopal Jn → Mumbai CSMT, Sleeper).
        </p>
      </motion.div>
    </section>
  );
}
