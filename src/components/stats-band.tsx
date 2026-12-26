"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/* Compact metric strip that sits right under the search area. Figures are the
   real ones from the mock engine's BPL→CSMT scenario (118 naive stops → 5 live
   calls ≈ 96% fewer), so the strip never overstates what the agent does. */

const METRICS: { value: string; label: string; accent?: boolean }[] = [
  { value: "96%", label: "fewer availability calls than naive probing", accent: true },
  { value: "118", label: "downstream stops read in a single pass" },
  { value: "0", label: "bookings taken — search and compare only" },
  { value: "1", label: "train, end to end — you never change trains" },
];

/* Cell borders: mobile is a 2×2 grid (divider after row 1, between columns);
   sm and up is a single row of 4 (dividers between columns only). */
const CELL_BORDERS = [
  "border-b border-r sm:border-b-0",
  "border-b sm:border-b-0 sm:border-r",
  "border-r",
  "",
];

export function StatsBand() {
  const reduced = useReducedMotion();

  return (
    <section
      aria-label="Sandbox engine statistics"
      className="mx-auto mt-8 w-full max-w-6xl px-4 pb-2 sm:mt-10 sm:px-6"
      style={{ contentVisibility: "auto", containIntrinsicSize: "300px" }}
    >
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 200, damping: 26 }}
        className="rounded-[22px] border border-border/70 bg-card/70 px-4 py-4 backdrop-blur sm:px-6"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4">
          {METRICS.map((m, i) => (
            <div
              key={m.label}
              className={cn("border-border/60 px-2.5 py-2.5 sm:px-4 sm:py-3", CELL_BORDERS[i])}
            >
              <p
                className={cn(
                  "font-display text-2xl font-bold tracking-tight sm:text-3xl",
                  m.accent ? "text-success" : "text-foreground"
                )}
              >
                {m.value}
              </p>
              <p className="mt-1 text-[11.5px] leading-snug text-muted-foreground">{m.label}</p>
            </div>
          ))}
        </div>

        <p className="mt-3 border-t border-border/60 pt-2.5 font-mono text-[10.5px] leading-relaxed text-muted-foreground/80">
          Figures from the 12138 Punjab Mail sandbox run (Bhopal Jn → Mumbai CSMT, Sleeper).
        </p>
      </motion.div>
    </section>
  );
}
