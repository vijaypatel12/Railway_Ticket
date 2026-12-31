"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Layers, Split, TrainFront } from "lucide-react";
import { cn } from "@/lib/utils";

/* The mechanism section: why a waitlisted direct ticket says nothing about the
   shorter segments of the same train, told as three facts plus one compact
   quota-pool diagram (numbers mirror the engine's BPL→CSMT scenario). */

const FACTS = [
  {
    icon: Layers,
    title: "Quota pools are local",
    body: "Every station pair draws from its own GN quota pool. Bhopal→CSMT empties one pool; Bhopal→Nashik and Nashik→CSMT draw from two others. When the long-haul pool runs dry, the short-haul pools can still be full.",
  },
  {
    icon: TrainFront,
    title: "Same train, two tickets",
    body: "Two genuine tickets, one train: board on the first, and at the junction your second berth is already assigned. You change berths, not trains — luggage stays with you, and the halt gives you time to walk over.",
  },
  {
    icon: Split,
    title: "The junction is the trick",
    body: "The agent only pairs legs where the halt is long enough to switch berths and quota actually exists. Bhusaval, Nashik Road, Kalyan — big junctions with their own booking pools.",
  },
];

const POOLS: { label: string; status: string; note?: string; fill: number; tone: "danger" | "success" }[] = [
  { label: "BPL→CSMT", status: "WL 34", note: "nearly empty", fill: 12, tone: "danger" },
  { label: "BPL→NK", status: "CNF", fill: 85, tone: "success" },
  { label: "NK→CSMT", status: "CNF", fill: 70, tone: "success" },
];

export function WhySplits() {
  const reduced = useReducedMotion();

  return (
    <section
      id="why"
      aria-labelledby="why-title"
      className="mx-auto mt-12 w-full max-w-6xl scroll-mt-24 px-4 pb-4 sm:mt-16 sm:px-6"
      style={{ contentVisibility: "auto", containIntrinsicSize: "1050px" }}
    >
      <div className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">The mechanism</p>
        <h2 id="why-title" className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Why the direct list lies
        </h2>
        <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
          Waitlists are a property of station pairs, not trains. Three facts do the heavy lifting.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {FACTS.map((f, i) => (
          <motion.article
            key={f.title}
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 200, damping: 26, delay: i * 0.05 }}
            className="group rounded-[20px] border border-border/75 bg-card/75 p-4 backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-sm sm:p-5"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-secondary/50 text-primary transition-transform duration-300 group-hover:scale-105 group-hover:bg-accent">
                <f.icon className="size-4.5" aria-hidden="true" />
              </span>
              <h3 className="font-display text-[15.5px] font-semibold tracking-tight">{f.title}</h3>
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-muted-foreground">{f.body}</p>
          </motion.article>
        ))}
      </div>

      {/* One diagram, three pools: the drained long-haul pool against the two
          short-haul pools the split actually draws from. */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 200, damping: 26 }}
        className="mt-4 rounded-[22px] border border-border/70 bg-card/70 p-4 backdrop-blur sm:p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="font-display text-[13px] font-semibold tracking-tight">One drained pool vs two fresh ones</h3>
          <p className="font-mono text-[10.5px] text-muted-foreground">GN quota · Sleeper</p>
        </div>

        <div className="mt-3 space-y-2.5">
          {POOLS.map((p, i) => (
            <div key={p.label}>
              <div className="flex items-baseline justify-between gap-2 font-mono text-[10.5px]">
                <span className="text-foreground/80">{p.label}</span>
                <span className={cn("font-semibold", p.tone === "danger" ? "text-danger" : "text-success")}>
                  {p.status}
                  {p.note ? ` · ${p.note}` : ""}
                </span>
              </div>
              <div
                className="mt-1 h-2.5 rounded-full bg-muted"
                role="img"
                aria-label={`${p.label}: ${p.status}${p.note ? `, ${p.note}` : ""}`}
              >
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={
                    reduced
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 200, damping: 26, delay: 0.15 + i * 0.08 }
                  }
                  style={{ width: `${p.fill}%` }}
                  className={cn("h-full origin-left rounded-full", p.tone === "danger" ? "bg-danger" : "bg-success")}
                />
              </div>
            </div>
          ))}
        </div>

        <p className="mt-3 border-t border-border/50 pt-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
          Same train, same night, same class — three pools, three answers.
        </p>
      </motion.div>
    </section>
  );
}
