"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { Funnel, Link2, Radar, Route } from "lucide-react";

const STEPS = [
  {
    icon: Route,
    title: "Read the route graph",
    body: "The agent loads every stop your train makes after the boarding station — 118 on the Punjab Mail — in a single read. No per-stop scraping, no hammering the upstream.",
  },
  {
    icon: Funnel,
    title: "Filter to quota stations",
    body: "Only a few hundred stations in India hold GN quota pools. The agent keeps the handful of junctions where a split can legally be ticketed — 4 on this run — and skips the other 114 stops entirely.",
  },
  {
    icon: Radar,
    title: "Probe availability in parallel",
    body: "Live availability checks fan out to just those junctions, in parallel. Each probe returns CNF / RAC / WL for both sub-legs — 5 calls instead of 119, roughly 96% fewer than the naive approach.",
  },
  {
    icon: Link2,
    title: "Pair same-train legs",
    body: "The agent matches Leg 1 and Leg 2 on the same train number, verifies the halt is long enough to switch berths, and prices the pair. If no junction pairs up, you hear about it honestly.",
  },
];

/* 120-dot grid: 114 fade away, 4 glow — the whole filtering story in one view. */
function DotsCentrepiece() {
  const reduced = useReducedMotion();
  const GLOW = [23, 47, 71, 95]; // spread across the grid
  const dots = Array.from({ length: 120 }, (_, i) => i);

  return (
    <motion.div
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "-60px" }}
      className="rounded-[22px] border border-border/70 bg-card/70 p-5 backdrop-blur sm:p-6"
      aria-label="118 stops reduce to 4 probes"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-[15px] font-semibold tracking-tight">
          118 stops <span className="text-muted-foreground/60">→</span>{" "}
          <span className="text-success">4 probes</span>
        </p>
        <p className="font-mono text-[11px] text-muted-foreground">96% fewer calls than naive probing</p>
      </div>

      <div className="mt-4 grid grid-flow-col grid-rows-10 gap-[3px]" role="img" aria-hidden="true">
        {dots.map((i) => {
          const glow = GLOW.includes(i);
          return (
            <motion.span
              key={i}
              variants={{
                hidden: { opacity: 0.3, scale: 1 },
                shown: glow
                  ? {
                      opacity: 1,
                      scale: 1.45,
                      backgroundColor: "var(--success)",
                      boxShadow: "0 0 10px var(--success)",
                    }
                  : { opacity: 0.14, scale: 1, backgroundColor: "var(--muted-foreground)" },
              }}
              transition={reduced ? { duration: 0 } : { duration: 0.7, delay: 0.15 + (i % 12) * 0.02 }}
              className={
                glow
                  ? "dot-breathe size-[7px] rounded-[2px] bg-muted-foreground sm:size-2"
                  : "size-[7px] rounded-[2px] bg-muted-foreground sm:size-2"
              }
              style={{ backgroundColor: "var(--muted-foreground)" }}
            />
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[11.5px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-[2px] bg-muted-foreground/25" aria-hidden="true" />
          stops skipped by the quota filter
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[2px] bg-success shadow-[0_0_8px_var(--success)]" aria-hidden="true" />
          junctions actually probed
        </span>
      </div>
    </motion.div>
  );
}

export function HowItWorks() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start 0.75", "end 0.7"] });
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="relative mx-auto mt-12 w-full max-w-6xl px-4 pb-8 sm:mt-16 sm:px-6"
      style={{ contentVisibility: "auto", containIntrinsicSize: "1400px" }}
      aria-labelledby="how-it-works-title"
    >
      <div className="mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Under the hood</p>
        <h2 id="how-it-works-title" className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
          How the agent thinks
        </h2>
        <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
          Four moves, executed in seconds — the same ones you just watched stream in the trace.
        </p>
      </div>

      {/* scroll progress */}
      <div className="mb-8 h-[3px] overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <motion.div className="h-full origin-left rounded-full bg-success" style={{ scaleX: progress }} />
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[1.05fr_1fr]">
        <div className="space-y-4">
          {STEPS.map((s, i) => (
            <motion.article
              key={s.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-70px" }}
              transition={{ type: "spring", stiffness: 200, damping: 26, delay: i * 0.05 }}
              className="group rounded-[20px] border border-border/75 bg-card/75 p-4 backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-sm sm:p-5"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-secondary/50 text-primary transition-transform duration-300 group-hover:scale-105 group-hover:bg-accent">
                  <s.icon className="size-4.5" aria-hidden="true" />
                </span>
                <h3 className="font-display text-[15.5px] font-semibold tracking-tight">
                  <span className="mr-2 font-mono text-[12px] font-semibold text-muted-foreground/60">
                    0{i + 1}
                  </span>
                  {s.title}
                </h3>
              </div>
              <p className="mt-2.5 text-[13px] leading-relaxed text-muted-foreground">{s.body}</p>
            </motion.article>
          ))}
        </div>

        <div className="lg:sticky lg:top-20">
          <DotsCentrepiece />
          <p className="mt-4 px-1 text-[12.5px] leading-relaxed text-muted-foreground">
            Fewer calls is not just speed — it is what keeps a tool like this polite to the upstream
            it reads from. The agent treats availability data as a privilege, not a firehose.
          </p>
        </div>
      </div>
    </section>
  );
}
